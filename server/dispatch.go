package main

import (
	"log"

	"towergame/server/model"
)

// Routes inbound commands to World calls.

// A command that changes the tower.
type builder func(*World, Inbound) error

// A question about one thing.
type inspector func(*World, Inbound) (Inspection, error)

// Building work. Each one answers with an error,
// or a fresh snapshot for every client.
var builders = map[string]builder{
	"placeroom": func(w *World, m Inbound) error {
		return w.Place(m.Room, m.Floor, m.Col, alignOrNeutral(m.Align))
	},
	"align": func(w *World, m Inbound) error {
		return w.SetAlign(m.Floor, m.Col, model.Alignment(m.Align))
	},
	"placebase": func(w *World, m Inbound) error {
		return w.BuildBase(m.Floor, m.Col)
	},
	"placestair": func(w *World, m Inbound) error {
		return w.PlaceStair(m.Floor, m.Col)
	},
	"placeescalator": func(w *World, m Inbound) error {
		return w.PlaceEscalator(m.Floor, m.Col)
	},
	"placeramp": func(w *World, m Inbound) error {
		return w.PlaceRamp(m.Floor, m.Col)
	},
	"placeelevator": func(w *World, m Inbound) error {
		return w.PlaceElevator(m.Floor, m.Col)
	},
	"remove": func(w *World, m Inbound) error {
		return w.Remove(m.Floor, m.Col)
	},
}

// Inspections. Each one answers the asker alone.
var inspectors = map[string]inspector{
	"inspect": func(w *World, m Inbound) (Inspection, error) {
		return w.InspectCell(m.Floor, m.Col)
	},
	"inspectsim": func(w *World, m Inbound) (Inspection, error) {
		return w.InspectSim(m.ID)
	},
	"inspectcar": func(w *World, m Inbound) (Inspection, error) {
		return w.InspectCar(m.ID)
	},
}

// An empty alignment means neutral.
func alignOrNeutral(s string) model.Alignment {
	if s == "" {
		return model.AlignNeutral
	}
	return model.Alignment(s)
}

// Routes one command to the World.
func (h *Hub) apply(cmd command) {
	if build, ok := builders[cmd.msg.Type]; ok {
		if err := build(h.world, cmd.msg); err != nil {
			cmd.client.fail(err)
			return
		}
		h.broadcast(h.world.Snapshot())
		return
	}
	if ask, ok := inspectors[cmd.msg.Type]; ok {
		info, err := ask(h.world, cmd.msg)
		cmd.client.reply(info, err, cmd.msg.Quiet)
		return
	}

	switch cmd.msg.Type {
	case "message":
		if h.world.PostMessage(cmd.msg.Text) {
			h.broadcast(h.world.ChatUpdate())
		}

	case "resync":
		// A full sweep heals any missed frame.
		// It doubles as a liveness probe.
		cmd.client.trySend(h.world.Snapshot())

	default:
		log.Printf("unknown message type: %q", cmd.msg.Type)
	}
}
