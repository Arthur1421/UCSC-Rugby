#!/usr/bin/env python3
"""Build calendar.ics (the subscribable team calendar) from data/schedule.json.

Run from the repository root:  python3 tools/build_calendar.py
A GitHub Action (.github/workflows/calendar.yml) runs this automatically
whenever data/schedule.json changes. Mirrors js/ics.js; keep them in step.
No third-party packages needed.
"""
import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TZID = "America/Los_Angeles"
PROGRAMS = {"mens": "Men's rugby", "womens": "Women's rugby", "club": "Whole club"}

VTIMEZONE = [
    "BEGIN:VTIMEZONE", f"TZID:{TZID}",
    "BEGIN:DAYLIGHT", "TZOFFSETFROM:-0800", "TZOFFSETTO:-0700", "TZNAME:PDT",
    "DTSTART:19700308T020000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "END:DAYLIGHT",
    "BEGIN:STANDARD", "TZOFFSETFROM:-0700", "TZOFFSETTO:-0800", "TZNAME:PST",
    "DTSTART:19701101T020000", "RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU", "END:STANDARD",
    "END:VTIMEZONE",
]


def esc(s):
    return str(s).replace("\\", "\\\\").replace("\n", "\\n").replace(",", "\\,").replace(";", "\\;")


def fold(line):
    out = []
    while len(line) > 60:
        out.append(line[:60])
        line = " " + line[60:]
    out.append(line)
    return "\r\n".join(out)


def fmt_time(t):
    h, m = map(int, t.split(":"))
    if (h, m) == (12, 0):
        return "noon"
    suffix = "a.m." if h < 12 else "p.m."
    h12 = h % 12 or 12
    return f"{h12}:{m:02d} {suffix}" if m else f"{h12} {suffix}"


def title(g):
    program = PROGRAMS.get(g["program"], g["program"])
    if g.get("type", "match") != "match":
        return g["title"] if g["program"] == "club" else f"{program}: {g['title']}"
    if "announced" in g.get("opponent", "").lower():
        return f"{program}: opponent to be announced"
    word = "at" if g.get("homeAway") == "away" else "vs."
    return f"{program} {word} {g['opponent']}"


def start_time(g):
    times = sorted([k["time"] for k in g.get("kickoffs", []) if k.get("time")] + ([g["time"]] if g.get("time") else []))
    return times[0] if times else ""


def event(g, venues, site_url, stamp):
    v = venues.get(g.get("venue"), {})
    d = date.fromisoformat(g["date"])
    lines = ["BEGIN:VEVENT", f"UID:{g['id']}@ucsc-rugby", f"DTSTAMP:{stamp}"]
    begin = start_time(g)
    if begin and not g.get("endDate"):
        start = datetime.combine(d, datetime.strptime(begin, "%H:%M").time())
        kicks = sorted(k["time"] for k in g.get("kickoffs", []) if k.get("time"))
        if g.get("endTime"):
            end = datetime.combine(d, datetime.strptime(g["endTime"], "%H:%M").time())
        elif kicks:
            end = datetime.combine(d, datetime.strptime(kicks[-1], "%H:%M").time()) + timedelta(minutes=100)
        else:
            end = start + timedelta(minutes=120)
        lines += [f"DTSTART;TZID={TZID}:{start:%Y%m%dT%H%M00}", f"DTEND;TZID={TZID}:{end:%Y%m%dT%H%M00}"]
    else:
        last = date.fromisoformat(g.get("endDate") or g["date"])
        lines += [f"DTSTART;VALUE=DATE:{d:%Y%m%d}", f"DTEND;VALUE=DATE:{last + timedelta(days=1):%Y%m%d}"]

    kicks_text = ", ".join(
        (f"{k['side']}-side {fmt_time(k['time'])}" if k.get("side") else f"{fmt_time(k['time'])} kickoff")
        for k in g.get("kickoffs", []) if k.get("time"))
    desc = [x for x in [
        {"home": "Home", "away": "Away", "neutral": "Neutral site"}.get(g.get("homeAway")),
        f"Kickoffs: {kicks_text}" if kicks_text else None,
        g.get("notes"),
        f"Schedule: {site_url}schedule.html" if site_url else None,
    ] if x]
    location = ", ".join(x for x in [v.get("name"), v.get("address")] if x)
    lines.append(f"SUMMARY:{esc('UC Santa Cruz ' + title(g))}")
    if location:
        lines.append(f"LOCATION:{esc(location)}")
    if desc:
        lines.append(f"DESCRIPTION:{esc(chr(10).join(desc))}")
    if v.get("lat") is not None:
        lines.append(f"GEO:{v['lat']};{v['lng']}")
    lines.append("END:VEVENT")
    return lines


def main():
    schedule = json.loads((ROOT / "data/schedule.json").read_text(encoding="utf-8"))
    site = json.loads((ROOT / "data/site.json").read_text(encoding="utf-8"))
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//UC Santa Cruz Rugby//Schedule//EN",
             "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:UC Santa Cruz Rugby",
             f"X-WR-TIMEZONE:{TZID}", "REFRESH-INTERVAL;VALUE=DURATION:PT12H", *VTIMEZONE]
    for g in sorted(schedule["games"], key=lambda g: (g["date"], start_time(g) or "99")):
        lines += event(g, schedule["venues"], site.get("siteUrl", ""), stamp)
    lines.append("END:VCALENDAR")
    out = "\r\n".join(fold(line) for line in lines) + "\r\n"
    with open(ROOT / "calendar.ics", "w", encoding="utf-8", newline="") as f:
        f.write(out)
    print(f"Wrote calendar.ics with {len(schedule['games'])} events")


if __name__ == "__main__":
    main()
