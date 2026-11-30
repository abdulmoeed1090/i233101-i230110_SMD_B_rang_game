// gameLogic.js
// All the RULES of Rang live in this file. There is no screen code here.
//
// The whole game is stored in ONE plain object called "g" (the game object).
// Every function below receives g, changes it, and (if something is not
// allowed) returns an error message as a string. An empty string '' means OK.
//
// Seats: 0 = You (bottom), 1 = West (left), 2 = Partner (top), 3 = East (right)
// Play goes clockwise: 0 -> 1 -> 2 -> 3 -> 0
// Teams: You + Partner (team 0)   vs   West + East (team 1)

export const SUITS = ['S', 'H', 'C', 'D'];
export const SUIT_SYMBOL = { S: '♠', H: '♥', C: '♣', D: '♦' };
export const SUIT_NAME = { S: 'Spades', H: 'Hearts', C: 'Clubs', D: 'Diamonds' };
export const PLAYER_NAMES = ['You', 'West', 'Partner', 'East'];
export const MIN_BID = 8;
export const MAX_BID = 13;

// ---------- small helper functions ----------

// Turns 14 into 'A', 13 into 'K' and so on.
export function rankLabel(rank) {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

// Seats 0 and 2 are team 0, seats 1 and 3 are team 1.
export function teamOf(player) {
  return player % 2;
}

// Makes a full copy of the game object so React sees a "new" state.
export function copyGame(g) {
  return JSON.parse(JSON.stringify(g));
}


// if the hand has same suit's card
export function hasSuit(hand, suit) {
  for (let i = 0; i < hand.length; i++) {
    if (hand[i].suit === suit) {
      return true;
    }
  }
  return false;
}

// store the last 5 logs
export function addLog(g, text) {
  g.log.push(text);
  if (g.log.length > 5) {
    g.log.shift(); // remove the oldest line
  }
}

// ---------- deck ----------

function makeDeck() {
  const deck = [];
  for (let s = 0; s < SUITS.length; s++) {
    for (let rank = 2; rank <= 14; rank++) {
      deck.push({ suit: SUITS[s], rank: rank });
    }
  }
  return deck; // 52 cards, aces are 14 so they are high
}


// using random() to shuffle the deck
function shuffleDeck(deck) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = deck[i];
    deck[i] = deck[j];
    deck[j] = temp;
  }
  return deck;
}

// Groups a hand by suit, highest card first.
export function sortHand(hand) {
  hand.sort(function (a, b) {
    if (a.suit !== b.suit) {
      return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
    }
    return b.rank - a.rank;
  });
}

// ---------- starting a hand ----------

// Creates a brand new hand: shuffles and deals 5 cards to each player.
export function newHand() {
  const deck = shuffleDeck(makeDeck());
  const g = {
    phase: 'bidding', // bidding -> choosingRang -> playing <-> trickDone -> handOver
    hands: [[], [], [], []],
    deckRest: [], // the 32 cards still to be dealt after the rang is chosen
    bidTurn: 0, // whose turn it is to bid
    bids: [null, null, null, null], // null = not yet, 0 = pass, 8..13 = bid
    highBid: 0,
    bidder: -1,
    rangCard: null, // the face-down card
    rangSuit: null,
    rangRevealed: false,
    turn: 0,
    trick: [], // cards on the table: { player, card }
    ledSuit: null,
    trickNumber: 1,
    trickWinner: -1,
    teamTricks: [0, 0], // tricks already collected by each team
    pile: 0, // tricks waiting in the middle (only after the reveal)
    pileWinner: -1, // who won the most recent trick in the pile
    winnerTeam: -1,
    resultText: '',
    log: [],
  };

  let pos = 0;
  // distributing 4 sets of 5 cards initially
  for (let round = 0; round < 5; round++) {
    for (let p = 0; p < 4; p++) {
      g.hands[p].push(deck[pos]);
      pos++;
    }
  }
  // store the rest 32 cards in deckRest
  while (pos < deck.length) {
    g.deckRest.push(deck[pos]);
    pos++;
  }
  for (let p = 0; p < 4; p++) {
    sortHand(g.hands[p]);
  }
  addLog(g, 'New hand dealt: 5 cards each. Bidding starts with you.');
  return g;
}

// ---------- bidding ----------

// amount 0 means pass. Otherwise it must be 8..13 and higher than the current bid.
export function placeBid(g, player, amount) {
  if (g.phase !== 'bidding') {
    return 'Bidding is already over.';
  }
  if (g.bidTurn !== player) {
    return 'It is not your turn to bid.';
  }
  if (amount !== 0) {
    if (amount < MIN_BID || amount > MAX_BID) {
      return 'A bid must be between 8 and 13.';
    }
    if (amount <= g.highBid) {
      return 'Bid higher than ' + g.highBid + ' or pass.';
    }
  }

  g.bids[player] = amount;
  if (amount === 0) {
    addLog(g, PLAYER_NAMES[player] + ': pass');
  } else {
    g.highBid = amount;
    g.bidder = player;
    addLog(g, PLAYER_NAMES[player] + ': bid ' + amount);
  }

  g.bidTurn = g.bidTurn + 1;
  if (g.bidTurn === 4) {
    finishBidding(g);
  }
  return '';
}

// finish the initial bidding step

function finishBidding(g) {
  if (g.highBid === 0) {
    // Rule: if all four players pass, the first player at the table bids 8.
    g.bidder = 0;
    g.highBid = 8;
    addLog(g, 'Everyone passed, so you become the bidder with a bid of 8.');
  } 
   // if bid is entered 
  else {
    let who = PLAYER_NAMES[g.bidder];
    if (g.bidder === 0) {
      who = 'You are';
    } else {
      who = who + ' is';
    }
    addLog(g, who + ' the bidder with a bid of ' + g.highBid + '.');
  }
  g.phase = 'choosingRang';
}

// ---------- choosing the rang ----------

// The bidder puts one of the 5 cards face down. Its suit becomes the rang.
export function chooseRang(g, player, cardIndex) {
  if (g.phase !== 'choosingRang') {
    return 'The rang cannot be chosen now.';
  }
  if (player !== g.bidder) {
    return 'Only the bidder chooses the rang.';
  }
  if (cardIndex < 0 || cardIndex >= g.hands[player].length) {
    return 'Pick one of your cards.';
  }

  const card = g.hands[player].splice(cardIndex, 1)[0];
  g.rangCard = card;
  g.rangSuit = card.suit;

  // Deal the remaining 32 cards, 
  // add 8 more to each player
  for (let p = 0; p < 4; p++) {
    for (let k = 0; k < 8; k++) {
      g.hands[p].push(g.deckRest.pop());
    }
    sortHand(g.hands[p]);
  }

  // if you are the bidder 
  if (player === 0) {
    addLog(g, 'You hid a card. The rang is ' + SUIT_NAME[card.suit] + ' (only you know).');
  } else {
    addLog(g, PLAYER_NAMES[player] + ' hid a card. The rang is secret.');
  }

  g.phase = 'playing';
  g.trickNumber = 1;
  g.trick = [];
  g.ledSuit = null;
  // the bidder leads the first card
  g.turn = g.bidder; 
  return '';
}

// ---------- the rang reveal ----------

// Can this player reveal the rang right now?
// Rule: the bidder at any time, or any player who cannot follow the led suit.
export function canRevealRang(g, player) {
  if (g.phase !== 'playing') return false;
  if (g.rangRevealed) return false;
  if (g.turn !== player) return false;
  if (g.trick.length === 4) return false;
  if (player === g.bidder) return true;
  if (g.trick.length > 0 && !hasSuit(g.hands[player], g.ledSuit)) return true;
  return false;
}

function doReveal(g, text) {
  g.rangRevealed = true;
  // The hidden card goes back into the bidder's hand (back to 13 cards).
  g.hands[g.bidder].push(g.rangCard);
  g.rangCard = null;
  sortHand(g.hands[g.bidder]);
  addLog(g, text + ' The rang is ' + SUIT_NAME[g.rangSuit] + ' ' + SUIT_SYMBOL[g.rangSuit] + '!');
}

export function revealRang(g, player) {
  if (g.rangRevealed) {
    return 'The rang is already revealed.';
  }
  if (!canRevealRang(g, player)) {
    return 'Only the bidder, or a player who cannot follow suit, can reveal the rang.';
  }
  doReveal(g, PLAYER_NAMES[player] + ' revealed the rang.');
  return '';
}

// ---------- playing tricks ----------

// Does the challenger card beat the best card on the table so far?
export function beats(g, challenger, best) {
  if (g.rangRevealed) {
    const challengerIsRang = challenger.suit === g.rangSuit;
    const bestIsRang = best.suit === g.rangSuit;
    if (challengerIsRang && !bestIsRang) return true; // any rang card beats other suits
    if (!challengerIsRang && bestIsRang) return false;
    if (challengerIsRang && bestIsRang) return challenger.rank > best.rank;
  }
  // No rang involved: only a higher card of the led suit can win.
  if (challenger.suit === g.ledSuit && best.suit === g.ledSuit) {
    return challenger.rank > best.rank;
  }
  return false;
}

// Who is winning the trick right now? Returns { player, card }.
export function winningEntry(g) {
  let best = g.trick[0];
  for (let i = 1; i < g.trick.length; i++) {
    if (beats(g, g.trick[i].card, best.card)) {
      best = g.trick[i];
    }
  }
  return best;
}


// ---------Place the card on your turn----------
export function playCard(g, player, cardIndex) {
  
  if (g.phase === 'trickDone') {
    return 'Press Continue to start the next trick.';
  }
  if (g.phase !== 'playing') {
    return 'You cannot play a card right now.';
  }
  if (g.turn !== player) {
    return 'It is not your turn yet.';
  }
  const hand = g.hands[player];
  if (cardIndex < 0 || cardIndex >= hand.length) {
    return 'That card does not exist.';
  }
  const card = hand[cardIndex];

  // Rule: you must follow the led suit if you can.
  if (g.trick.length > 0 && card.suit !== g.ledSuit && hasSuit(hand, g.ledSuit)) {
    return 'Follow suit: play a ' + SUIT_NAME[g.ledSuit] + ' card.';
  }

  hand.splice(cardIndex, 1);
  if (g.trick.length === 0) {
    g.ledSuit = card.suit;
  }
  g.trick.push({ player: player, card: card });

  if (g.trick.length === 4) {
    completeTrick(g);
  } else {
    g.turn = (player + 1) % 4; // clockwise
  }
  return '';
}

// Called when 4 cards are on the table. Finds the winner and scores the trick.
function completeTrick(g) {
  const winner = winningEntry(g).player;
  const team = teamOf(winner);
  g.trickWinner = winner;

  let who = PLAYER_NAMES[winner] + ' wins';
  if (winner === 0) {
    who = 'You win';
  }
  const n = g.trickNumber;

  if (!g.rangRevealed) {
    // Before the reveal the trick goes to the winning team straight away.
    g.teamTricks[team] = g.teamTricks[team] + 1;
    addLog(g, who + ' trick ' + n + '.');
  } else if (g.pile > 0 && g.pileWinner === winner) {
    // After the reveal: same player wins two in a row -> takes the whole pile.
    const count = g.pile + 1;
    g.teamTricks[team] = g.teamTricks[team] + count;
    g.pile = 0;
    g.pileWinner = -1;
    addLog(g, who + ' trick ' + n + ' again and collect ' + count + ' tricks from the middle!');
  } else {
    // After the reveal the trick waits in the middle.
    g.pile = g.pile + 1;
    g.pileWinner = winner;
    addLog(g, who + ' trick ' + n + '. It waits in the middle (' + g.pile + ').');
  }

  // After the last trick, anything left in the middle goes to its winner's team.
  if (n === 13 && g.pile > 0) {
    g.teamTricks[team] = g.teamTricks[team] + g.pile;
    addLog(g, 'Last trick: the ' + g.pile + ' tricks left in the middle go to the winner.');
    g.pile = 0;
    g.pileWinner = -1;
  }

  g.phase = 'trickDone';
}

// Call after finishing a trick successfully
export function nextTrick(g) {
  if (g.phase !== 'trickDone') {
    return 'There is no finished trick to continue from.';
  }
  // all 13 tricks are done
  if (g.trickNumber === 13) {
    finishHand(g);
    return '';
  }
  g.log = [];
  g.trickNumber = g.trickNumber + 1;
  g.trick = [];
  g.ledSuit = null;
  g.turn = g.trickWinner; // the winner leads the next trick
  g.phase = 'playing';

  // The bidder needs the hidden card for trick 13, so it is turned over now.
  if (g.trickNumber === 13 && !g.rangRevealed) {
    doReveal(g, 'Last trick: the hidden card must be played.');
  }
  return '';
}

// complete one hand -> complete 13 tricks
function finishHand(g) {
  const bidTeam = teamOf(g.bidder);
  const took = g.teamTricks[bidTeam];
  let winner = bidTeam;
  if (took < g.highBid) {
    winner = 1 - bidTeam; // the bidding team fell short, defenders win
  }
  g.winnerTeam = winner;
  g.phase = 'handOver';

  let bidName = 'The opponents';
  if (bidTeam === 0) {
    bidName = 'Your team';
  }
  let text = bidName + ' bid ' + g.highBid + ' and took ' + took + ' of 13 tricks. ';
  if (winner === 0) {
    text = text + 'Your team wins this hand!';
  } else {
    text = text + 'The opponents win this hand.';
  }
  g.resultText = text;
}
