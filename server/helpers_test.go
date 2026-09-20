package main

import (
	"testing"

	"towergame/server/model"
)

// Builds a shaft with one car, or fails the test.
func addShaft(t *testing.T, w *World, top, col int) model.ShaftID {
	t.Helper()
	shaft, _, err := w.grid.PlaceElevator(top, col)
	if err != nil {
		t.Fatalf("elevator at column %d: %v", col, err)
	}
	w.addCar(shaft)
	return shaft
}
