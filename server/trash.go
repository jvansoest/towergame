package main

import (
	"fmt"
	"towergame/server/model"
)

// Bins fill, disposals hold, the week empties.
const (
	trashFull       = 100 // a producer shuts at this
	trashPerSale    = 5   // food and retail, per customer
	trashPerClean   = 20  // housekeeping, per room cleaned
	trashFeePerUnit = 2   // weekly pickup price
)

// Tips each full producer's load into a disposal.
func (w *World) manageTrash() {
	if w.tick%visitorEvery != 0 {
		return
	}
	for i, r := range w.grid.Rooms {
		rt := model.RoomTypes[r.Type]
		if rt.TrashMax > 0 || r.Trash < trashFull {
			continue
		}
		d := w.bestDisposal(r.Trash)
		if d < 0 {
			continue
		}
		w.grid.Rooms[d].Trash += r.Trash
		w.grid.Rooms[i].Trash = 0
	}
}

// The disposal with the most free space for n units,
// or -1 when none fits.
func (w *World) bestDisposal(n int) int {
	best := -1
	free := 0
	for i, r := range w.grid.Rooms {
		limit := model.RoomTypes[r.Type].TrashMax
		if limit-r.Trash < n {
			continue
		}
		if f := limit - r.Trash; f > free {
			best, free = i, f
		}
	}
	return best
}

// Empties every disposal and books the pickup. Like
// upkeep, it settles through the quarter's net.
func (w *World) collectTrash() {
	units := 0
	for i, r := range w.grid.Rooms {
		if model.RoomTypes[r.Type].TrashMax > 0 {
			units += r.Trash
			w.grid.Rooms[i].Trash = 0
		}
	}
	if units == 0 {
		return
	}
	w.books.garbage += units * trashFeePerUnit
	w.PostMessage(fmt.Sprintf("Garbage pickup: %d units for $%d.", units, units*trashFeePerUnit))
}
