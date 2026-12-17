package main

import "time"

// Simulation ticks per second.
const tickHz = 30

// Fixed timestep per tick.
const dtSeconds = 1.0 / float64(tickHz)

// Stream sim positions every few ticks.
const broadcastEvery = 3

// Inbound message plus its sender.
type command struct {
	client *Client
	msg    Inbound
}

// Networking hub. Routes commands to the World.
type Hub struct {
	clients    map[*Client]bool
	register   chan *Client
	unregister chan *Client
	commands   chan command
	world      *World
	tickCount  uint64
}

func newHub() *Hub {
	return &Hub{
		clients:    make(map[*Client]bool),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		commands:   make(chan command),
		world:      newWorld(),
	}
}

// Runs the loop: connections, commands, ticks.
func (h *Hub) run() {
	ticker := time.NewTicker(time.Second / tickHz)
	defer ticker.Stop()

	for {
		select {
		case c := <-h.register:
			h.clients[c] = true
			// Send current state to newcomer.
			c.trySend(h.world.ChatUpdate())
			c.trySend(h.world.Snapshot())

		case c := <-h.unregister:
			if _, ok := h.clients[c]; ok {
				delete(h.clients, c)
				close(c.send)
			}

		case cmd := <-h.commands:
			h.apply(cmd)

		case <-ticker.C:
			if h.world.Step(dtSeconds) {
				h.broadcast(h.world.Snapshot())
			}
			if rep := h.world.TakeReport(); rep != nil {
				h.broadcast(*rep)
			}
			h.tickCount++
			if h.tickCount%broadcastEvery == 0 {
				h.broadcast(h.world.SimsUpdate())
			}
		}
	}
}

// Sends msg to all clients.
// A client with a full queue loses
// the whole link, not just this frame:
// closing the channel ends its writer,
// closing the socket ends its reader.
func (h *Hub) broadcast(msg any) {
	for c := range h.clients {
		select {
		case c.send <- msg:
		default:
			close(c.send)
			c.sever()
			delete(h.clients, c)
		}
	}
}
