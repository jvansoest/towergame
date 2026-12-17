package main

import (
	"fmt"
	"log"
	"math"

	"towergame/server/model"
	"towergame/server/transport"
)

// Income and costs. A quarter is one game week.
const (
	quarterDays      = weekDays // a quarter is one game week
	upkeepShare      = 20   // room upkeep: 1/20 of cost
	carUpkeep        = 1500 // per elevator car
	shaftFloorUpkeep = 250  // per floor a shaft serves
	stairUpkeep      = 100
	escalatorUpkeep  = 600
	rampUpkeep       = 400
	calmStress       = 40.0 // tenants above this pay half
	furiousStress    = 70.0 // tenants above this pay nothing
)

// Money moved so far this quarter, by kind.
type ledger struct {
	hotel   int // guest rent
	sales   int // customers
	leases  int
	events  int // VIP rewards and penalties
	upkeep  int
	garbage int // weekly trash pickup
}

// Whether the budget covers a price.
func (w *World) afford(price int) error {
	if w.money < price {
		return fmt.Errorf("need $%d, have $%d", price, w.money)
	}
	return nil
}

// Pays for building work.
func (w *World) spend(price int) { w.money -= price }

// Demolition pays half the price back.
func (w *World) refund(price int) { w.money += price / 2 }

// Takes money in, and books where it came from.
func (w *World) earn(into *int, n int) {
	w.money += n
	*into += n
}

// Pays for a customer who has just arrived.
func (w *World) sell(p *sim) {
	j := w.grid.RoomAt(p.homeF, p.homeC)
	if j < 0 {
		return
	}
	rt := model.RoomTypes[w.grid.Rooms[j].Type]
	w.earn(&w.books.sales, rt.Sale)
	// Serving customers fills the bins.
	if rt.Category == model.CategoryFood || rt.Category == model.CategoryRetail {
		w.grid.Rooms[j].Trash += trashPerSale
	}
}

// How much of its lease a room pays. Tenants who
// waited too long for the elevator pay less.
func (w *World) leaseShare(r model.Room) float64 {
	worst := 0.0
	for _, p := range w.sims {
		if p.livesIn(r) {
			worst = math.Max(worst, p.peak)
		}
	}
	switch {
	case worst >= furiousStress:
		return 0
	case worst >= calmStress:
		return 0.5
	}
	return 1
}

// What the tower costs to keep for one quarter.
func (w *World) upkeep() int {
	total := 0
	for _, r := range w.grid.Rooms {
		total += model.RoomTypes[r.Type].Cost / upkeepShare
	}
	for _, e := range w.grid.Elevators {
		floors := e.Top - e.Bottom + 1
		total += floors*shaftFloorUpkeep +
			len(w.bank.CarsIn(transport.ShaftID(e.ID)))*carUpkeep
	}
	for _, s := range w.grid.Stairs {
		if s.Escalator {
			total += escalatorUpkeep
		} else {
			total += stairUpkeep
		}
	}
	return total + len(w.grid.Ramps)*rampUpkeep
}

// Collects leases, pays upkeep, and files the report.
func (w *World) closeQuarter() {
	w.collectTrash()
	for _, r := range w.grid.Rooms {
		if lease := model.RoomTypes[r.Type].Lease; lease > 0 {
			w.books.leases += int(float64(lease) * w.leaseShare(r))
		}
	}
	w.books.upkeep = w.upkeep()
	// Rent, sales, and events were paid as they happened.
	// Only leases less upkeep and garbage settles now.
	net := w.books.leases - w.books.upkeep - w.books.garbage
	w.money += net
	total := net + w.books.hotel + w.books.sales + w.books.events
	w.quarter++
	w.profitable = total > 0
	w.report = &Report{
		Type:    "report",
		Quarter: w.quarter,
		Hotel:   w.books.hotel,
		Sales:   w.books.sales,
		Leases:  w.books.leases,
		Events:  w.books.events,
		Upkeep:  w.books.upkeep,
		Garbage: w.books.garbage,
		Net:     total,
		Money:   w.money,
	}
	log.Printf("quarter %d: net $%d, money $%d", w.quarter, w.report.Net, w.money)
	w.books = ledger{}
	for _, p := range w.sims {
		p.peak = p.stress
	}
}

// Hands over the finished report, once.
func (w *World) TakeReport() *Report {
	r := w.report
	w.report = nil
	return r
}
