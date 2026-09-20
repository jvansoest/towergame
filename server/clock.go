package main

// In-game time scale.
const (
	gameMinutesPerRealSecond = 8.0
	startMinuteOfDay         = 7 * 60 // start at 07:00
	minutesPerDay            = 24 * 60
	weekDays                 = 3 // days in a week; a quarter is one week
	workDays                 = 2 // the first days of the week
)

// In-game date and time.
type Clock struct {
	Day    int `json:"day"`    // 1-based
	Hour   int `json:"hour"`   // 0..23
	Minute int `json:"minute"` // 0..59
}

// Weekdays are the first days of the week.
func isWeekday(day int) bool {
	return (day-1)%weekDays < workDays
}

// Minutes since midnight. Hours run from here.
func (c Clock) MinuteOfDay() int { return c.Hour*60 + c.Minute }

// Whether work and school are on today.
func (c Clock) Weekday() bool { return isWeekday(c.Day) }

// Converts in-game seconds to a Clock.
func clockFromSimTime(simTime float64) Clock {
	total := startMinuteOfDay + int(simTime*gameMinutesPerRealSecond)
	dayMinutes := ((total % minutesPerDay) + minutesPerDay) % minutesPerDay
	return Clock{
		Day:    total/minutesPerDay + 1,
		Hour:   dayMinutes / 60,
		Minute: dayMinutes % 60,
	}
}

// The moment the tower has reached.
func (w *World) now() Clock { return clockFromSimTime(w.simTime) }
