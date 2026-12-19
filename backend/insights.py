"""Compare equal windows of local calendar days, including days without activity."""
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from uuid import UUID
from zoneinfo import ZoneInfo


def local_time(timestamp: datetime, zone: ZoneInfo) -> datetime:
    # SQLite returns naive UTC timestamps even for timezone-aware columns.
    if timestamp.tzinfo is None:
        timestamp = timestamp.replace(tzinfo=UTC)
    return timestamp.astimezone(zone)


@dataclass
class Totals:
    minutes: int
    commits: int
    active_days: int
    longest_streak: int


@dataclass
class Comparison:
    start: date
    end: date
    current: Totals
    previous: Totals


@dataclass
class PursuitStats:
    id: UUID
    name: str
    status: str
    last_active: date | None
    current: Totals
    previous: Totals


@dataclass
class Skill:
    name: str
    minutes: int
    commits: int


@dataclass
class Experiment:
    id: UUID
    pursuit_id: UUID
    name: str
    hypothesis: str
    state: str
    verdict: str | None
    activity: Totals
    main: Totals


@dataclass
class Completion:
    id: UUID
    pursuit_id: UUID
    title: str
    day: date
    elapsed_days: int


@dataclass
class Milestones:
    finished: list[Completion]
    previous_count: int
    undated_count: int
    open_count: int


@dataclass
class JournalEntry:
    id: str
    pursuit_id: UUID | None
    day: date
    kind: str
    body: str


@dataclass
class Report:
    period: Comparison
    week: Comparison
    trend: list[Comparison]
    pursuits: list[PursuitStats]
    skills: list[Skill]
    pattern: list[list[int]]
    milestones: Milestones
    experiments: list[Experiment]
    reflections: list[JournalEntry]


class Window:
    def __init__(self, today: date, days: int, zone: ZoneInfo):
        self.zone = zone
        self.days = days
        self.today = today
        self.start = today - timedelta(days=days - 1)
        self.previous_start = self.start - timedelta(days=days)
        self.until = self.midnight(today + timedelta(days=1))

    def midnight(self, day: date) -> datetime:
        return datetime.combine(day, datetime.min.time(), self.zone).astimezone(UTC)

    def day(self, timestamp: datetime) -> date:
        return local_time(timestamp, self.zone).date()


class Activity:
    """Index each commit by local date, original branch, pursuit and skill once."""

    def __init__(self, window: Window, commits):
        self.window = window
        self.daily = defaultdict(list)
        self.by_pursuit = defaultdict(list)
        self.by_branch = defaultdict(list)
        self.skills: dict[str, Skill] = {}
        self.pattern = [[0] * 4 for _ in range(7)]
        for commit in commits:
            timestamp = local_time(commit.created_at, window.zone)
            day = timestamp.date()
            self.daily[day].append(commit.duration)
            current = day >= window.start
            self.by_pursuit[commit.pursuit_id, current].append((day, commit.duration))
            if not current:
                continue
            self.by_branch[commit.pursuit_id, commit.branch].append((day, commit.duration))
            self.pattern[day.weekday()][timestamp.hour // 6] += 1
            for name in commit.skills:
                skill = self.skills.setdefault(name.casefold(), Skill(name, 0, 0))
                skill.minutes += commit.duration
                skill.commits += 1

    @staticmethod
    def totals(entries) -> Totals:
        days = set()
        minutes = count = 0
        for day, duration in entries:
            minutes += duration
            count += 1
            days.add(day)
        previous = None
        longest = streak = 0
        for day in sorted(days):
            streak = streak + 1 if previous and (day - previous).days == 1 else 1
            longest = max(streak, longest)
            previous = day
        return Totals(minutes, count, len(days), longest)

    def compare(self, start: date, size: int, offset: int) -> Comparison:
        def summarize(first):
            dates = (first + timedelta(days=i) for i in range(size))
            return self.totals((day, duration) for day in dates for duration in self.daily.get(day, ()))

        return Comparison(start, start + timedelta(days=size - 1), summarize(start),
                          summarize(start - timedelta(days=offset)))

    def report(self, pursuits, branches, milestones: Milestones, reflections: list[JournalEntry]) -> Report:
        w = self.window
        size = {7: 1, 28: 7, 84: 7, 364: 28}[w.days]
        trend = [self.compare(w.start + timedelta(days=i), size, w.days) for i in range(0, w.days, size)]
        progress = [
            PursuitStats(p.id, p.name, p.status, w.day(p.last_active) if p.last_active else None,
                         self.totals(self.by_pursuit[p.id, True]), self.totals(self.by_pursuit[p.id, False]))
            for p in pursuits
        ]
        main = {p.id: self.totals(self.by_branch[p.id, "main"]) for p in pursuits}
        experiments = [
            Experiment(b.id, b.pursuit_id, b.name, b.hypothesis, b.state, b.verdict,
                       self.totals(self.by_branch[b.pursuit_id, b.name]), main[b.pursuit_id])
            for b in branches
            if b.state == "open" or (b.pursuit_id, b.name) in self.by_branch or w.day(b.created_at) >= w.start
        ]
        return Report(
            self.compare(w.start, w.days, w.days), self.compare(w.today - timedelta(days=6), 7, 7),
            trend, sorted(progress, key=lambda p: (-p.current.minutes, p.name.casefold())),
            sorted(self.skills.values(), key=lambda s: (-s.minutes, s.name.casefold())),
            self.pattern, milestones, experiments, reflections,
        )
