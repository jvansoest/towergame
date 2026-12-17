package main

import (
	"testing"

	"towergame/server/model"
)

// An underground floor with a disposal and a diner.
func disposalWorld(t *testing.T) *World {
	t.Helper()
	w := newWorld()
	for c := 0; c < 28; c++ {
		w.grid.SetBuilt(-1, c, true)
	}
	if err := w.Place("garbage", -1, 1, model.AlignNeutral); err != nil {
		t.Fatal(err)
	}
	if err := w.Place("burger", -1, 8, model.AlignNeutral); err != nil {
		t.Fatal(err)
	}
	setClock(w, 12, 0)
	return w
}

// Rooms the disposal serves: index 0, then the diner.
func disposalRooms(w *World) (*model.Room, *model.Room) {
	return &w.grid.Rooms[0], &w.grid.Rooms[1]
}

// Sales fill a shop's bins.
func TestSalesFillBins(t *testing.T) {
	w, r := roomWorld(t, "shop")
	for i := 0; i < 1800; i++ {
		w.Step(1.0 / 30)
	}
	served := w.books.sales / model.RoomTypes["shop"].Sale
	if served <= 0 {
		t.Fatal("no customer ever bought anything")
	}
	if w.grid.Rooms[0].Trash != served*trashPerSale {
		t.Fatalf("served %d, trash %d", served, w.grid.Rooms[0].Trash)
	}
	_ = r
}

// A full shop shuts and takes no customers.
func TestFullShopShuts(t *testing.T) {
	w, _ := roomWorld(t, "shop")
	w.grid.Rooms[0].Trash = trashFull
	if isOpen(w.grid.Rooms[0], 12*60) {
		t.Fatal("a full shop is still open")
	}
	for i := 0; i < 300; i++ {
		w.Step(1.0 / 30)
	}
	if w.books.sales != 0 {
		t.Fatalf("a closed shop sold $%d", w.books.sales)
	}
	if len(w.sims) != 0 {
		t.Fatalf("%d sims in a closed shop's world", len(w.sims))
	}
	for _, room := range w.Snapshot().Grid.Rooms {
		if room.Type == "shop" && room.Open {
			t.Fatal("the snapshot shows a full shop open")
		}
	}
}

// A full producer tips its load into a disposal.
func TestBinsTipToDisposal(t *testing.T) {
	w := disposalWorld(t)
	diner := w.grid.Rooms[1]
	diner.Trash = trashFull
	w.grid.Rooms[1] = diner
	for i := 0; i < 30; i++ {
		w.Step(1.0 / 30)
	}
	d, b := disposalRooms(w)
	if b.Trash != 0 {
		t.Fatalf("the diner keeps %d trash", b.Trash)
	}
	if d.Trash != trashFull {
		t.Fatalf("the disposal holds %d trash", d.Trash)
	}
	if !isOpen(*b, 12*60) {
		t.Fatal("the emptied diner stays closed")
	}
}

// A full disposal leaves producers shut; a nearly
// full one takes no partial load.
func TestFullDisposalBackpressure(t *testing.T) {
	w := disposalWorld(t)
	d, b := disposalRooms(w)
	d.Trash = model.RoomTypes["garbage"].TrashMax
	b.Trash = trashFull
	for i := 0; i < 30; i++ {
		w.Step(1.0 / 30)
	}
	if b.Trash != trashFull {
		t.Fatalf("a full disposal took trash: %d", b.Trash)
	}
	if isOpen(*b, 12*60) {
		t.Fatal("the diner should stay closed")
	}
	d.Trash = model.RoomTypes["garbage"].TrashMax - 50
	for i := 0; i < 30; i++ {
		w.Step(1.0 / 30)
	}
	if b.Trash != trashFull {
		t.Fatalf("a partial load moved: %d", b.Trash)
	}
}

// The weekly pickup empties and books its fee.
func TestPickupChargesAndReports(t *testing.T) {
	w := disposalWorld(t)
	d, _ := disposalRooms(w)
	d.Trash = 300
	before := w.money
	posts := len(w.messages)
	w.closeQuarter()
	if d.Trash != 0 {
		t.Fatalf("pickup left %d units", d.Trash)
	}
	fee := 300 * trashFeePerUnit
	if w.books.garbage != 0 {
		t.Fatalf("books not reset: %d", w.books.garbage)
	}
	rep := w.TakeReport()
	if rep == nil || rep.Garbage != fee {
		t.Fatalf("report %+v", rep)
	}
	if w.money != before+rep.Net {
		t.Fatalf("money %d, net %d", w.money, rep.Net)
	}
	if len(w.messages) <= posts {
		t.Fatal("no pickup message posted")
	}
}

// Cleans fill the housekeeping bin, and a full bin
// suspends new cleaning.
func TestCleansFillHousekeeping(t *testing.T) {
	w := newWorld()
	for c := 0; c < 16; c++ {
		w.grid.Built[0][c] = true
	}
	if err := w.Place("housekeeping", 0, 1, model.AlignNeutral); err != nil {
		t.Fatal(err)
	}
	if err := w.Place("hotel_single", 0, 8, model.AlignNeutral); err != nil {
		t.Fatal(err)
	}
	setClock(w, 12, 0)
	w.grid.Rooms[1].Dirty = true
	for i := 0; i < 1500 && w.grid.Rooms[1].Dirty; i++ {
		w.Step(1.0 / 30)
	}
	if w.grid.Rooms[1].Dirty {
		t.Fatal("the room never got cleaned")
	}
	if w.grid.Rooms[0].Trash != trashPerClean {
		t.Fatalf("bin at %d after one clean", w.grid.Rooms[0].Trash)
	}
	// A full bin: the next dirty room waits.
	w.grid.Rooms[0].Trash = trashFull
	w.grid.Rooms[1].Dirty = true
	for i := 0; i < 1500; i++ {
		w.Step(1.0 / 30)
	}
	if !w.grid.Rooms[1].Dirty {
		t.Fatal("maids worked with a full bin")
	}
}

// The seeded tower carries disposals and pays for them.
func TestSeedCollectsGarbage(t *testing.T) {
	w := newWorld()
	w.seed()
	bins := 0
	for _, r := range w.grid.Rooms {
		if model.RoomTypes[r.Type].TrashMax > 0 {
			bins++
		}
	}
	if bins != 2 {
		t.Fatalf("seed placed %d disposals", bins)
	}
	reps := runQuarters(t, w, 1)
	if len(reps) != 1 || reps[0].Garbage <= 0 {
		t.Fatalf("report %+v", reps)
	}
}
