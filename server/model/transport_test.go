package model

import "testing"

func TestPlaceStair(t *testing.T) {
	g := NewGrid(40, 10)
	// Bare ground has nothing behind the stair.
	if err := g.PlaceStair(0, 0); err == nil {
		t.Fatal("want a backing error on bare ground")
	}
	for f := 0; f < 2; f++ {
		for c := 0; c < 4; c++ {
			if err := g.BuildBase(f, c); err != nil {
				t.Fatalf("base (%d,%d): %v", f, c, err)
			}
		}
	}
	if err := g.PlaceStair(0, 0); err != nil {
		t.Fatalf("backed stair: %v", err)
	}
	if len(g.Stairs) != 1 {
		t.Fatalf("want 1 stair, got %d", len(g.Stairs))
	}
	if !g.Built[0][0] || !g.Built[1][0] {
		t.Fatal("stair rows should be built")
	}
}

func TestStairNeedsSupport(t *testing.T) {
	g := NewGrid(40, 10)
	if err := g.PlaceStair(2, 0); err == nil {
		t.Fatal("want support error, got nil")
	}
}

func TestStairCoexistsWithRoom(t *testing.T) {
	g := NewGrid(40, 10)
	g.Place("office", 0, 0) // spans cols 0..8 on floor 0
	g.Place("office", 1, 0) // the rooms back the whole stair
	// Stairs are a front layer, so rooms behind are fine.
	if err := g.PlaceStair(0, 2); err != nil {
		t.Fatalf("stair over a room should be allowed: %v", err)
	}
}

func TestStairOverlapsStair(t *testing.T) {
	g := NewGrid(40, 10)
	for f := 0; f < 2; f++ {
		for c := 0; c < 8; c++ {
			g.BuildBase(f, c)
		}
	}
	g.PlaceStair(0, 0)
	// Both runs are backed; overlap blocks this.
	if err := g.PlaceStair(0, 2); err == nil {
		t.Fatal("want stair overlap error, got nil")
	}
}

// A stair is hit through both of its rows,
// matching what the inspector highlights.
func TestRemoveStairOnEitherRow(t *testing.T) {
	g := NewGrid(40, 10)
	for c := 0; c < 4; c++ {
		g.BuildBase(0, c)
		g.BuildBase(1, c)
		g.BuildBase(0, c+10)
		g.BuildBase(1, c+10)
	}
	if err := g.PlaceStair(0, 0); err != nil {
		t.Fatalf("stair one: %v", err)
	}
	if err := g.PlaceStair(0, 10); err != nil {
		t.Fatalf("stair two: %v", err)
	}

	if _, ok := g.RemoveRunAt(1, 2); !ok { // landing row
		t.Fatal("landing-row click missed the first stair")
	}
	if _, ok := g.RemoveRunAt(0, 12); !ok { // foot row
		t.Fatal("foot-row click missed the second stair")
	}
	if len(g.Stairs) != 0 {
		t.Fatalf("want no stairs left, got %d", len(g.Stairs))
	}
}

func TestPlaceElevator(t *testing.T) {
	g := NewGrid(40, 20)
	if _, _, err := g.PlaceElevator(10, 5); err != nil {
		t.Fatalf("elevator: %v", err)
	}
	// It connects distant floors in one hop.
	wp, ok := g.Path(0, 0, 8, 30)
	if !ok {
		t.Fatal("elevator should connect floors 0 and 8")
	}
	if wp[len(wp)-1].Floor != 8 {
		t.Fatalf("route should reach floor 8, got %+v", wp[len(wp)-1])
	}
}

func TestExtendElevator(t *testing.T) {
	g := NewGrid(40, 20)
	g.PlaceElevator(5, 5)
	// Clicking the same shaft higher extends it, not a new one.
	_, extended, err := g.PlaceElevator(12, 6)
	if err != nil {
		t.Fatalf("extend: %v", err)
	}
	if !extended {
		t.Fatal("want extension, got a new elevator")
	}
	if len(g.Elevators) != 1 {
		t.Fatalf("want 1 elevator, got %d", len(g.Elevators))
	}
	if g.Elevators[0].Top != 12 {
		t.Fatalf("want top 12, got %d", g.Elevators[0].Top)
	}
}
