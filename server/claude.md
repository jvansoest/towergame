    Findings I reviewed but did not fix — worth a follow-up:
    - World is a god object (20 fields) and sim is a 40-field bag mixing ride, hotel, maid,
      and browse state; both want grouping into sub-structs.
    - Grid.Built / Grid.Below are two parallel representations of one thing, so every cell
      question branches on sign. IsBuilt/SetBuilt now encapsulate it fully, but ~30 test
      setups poke g.Built[f][c] directly.
    - Three copies of how many spots does this room want, and which is free (visitors.go
      ×2, subway.go), and two addVisitor calls followed by reaching for
      w.sims[len(w.sims)-1] — addVisitor should return the sim.
    - Identical queue-grouping block in layoutQueues and boardQueues.
    - stationSpot() ignores its ok, so a demolished station sends subway visitors to a bogus
      (0,7).
    - starText uses string(rune('0'+n)), which breaks above 9 stars.
    - clampCol(w *World, col int) takes the World as a parameter instead of being a method.
    - Building costs and refunds never reach the quarterly report, so capital spend is
      invisible in the books.

