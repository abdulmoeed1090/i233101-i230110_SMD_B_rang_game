// botLogic.js
// Decisions for the three computer players (West, Partner, East).
// The bots follow the same rules as you and they do NOT peek at the hidden
// rang: only the bidder knows it until it is revealed.

import {
  SUITS,
  teamOf,
  hasSuit,
  placeBid,
  chooseRang,
  playCard,
  revealRang,
  canRevealRang,
  beats,
  winningEntry,
} from './gameLogic';

// How strong is a card? Used for bidding.
function cardPoints(card) {
  if (card.rank === 14) return 3;
  if (card.rank === 13) return 2;
  if (card.rank === 12) return 1;
  return 0;
}

// The suit the hand holds the most cards of.
function longestSuit(hand) {
  let bestSuit = hand[0].suit;
  let bestCount = 0;
  for (let s = 0; s < SUITS.length; s++) {
    let count = 0;
    for (let i = 0; i < hand.length; i++) {
      if (hand[i].suit === SUITS[s]) {
        count++;
      }
    }
    if (count > bestCount) {
      bestCount = count;
      bestSuit = SUITS[s];
    }
  }
  return bestSuit;
}

// Index of the lowest card. suit = null means "any suit".
// avoidSuit = a suit to skip if possible (used when discarding).
function lowestIndex(hand, suit, avoidSuit) {
  let best = -1;
  for (let i = 0; i < hand.length; i++) {
    if (suit !== null && hand[i].suit !== suit) continue;
    if (avoidSuit && hand[i].suit === avoidSuit) continue;
    if (best === -1 || hand[i].rank < hand[best].rank) {
      best = i;
    }
  }
  if (best === -1 && avoidSuit) {
    return lowestIndex(hand, suit, null); // everything was the avoided suit
  }
  return best;
}

function highestIndex(hand, suit) {
  let best = -1;
  for (let i = 0; i < hand.length; i++) {
    if (suit !== null && hand[i].suit !== suit) continue;
    if (best === -1 || hand[i].rank > hand[best].rank) {
      best = i;
    }
  }
  return best;
}

// ---------- bidding ----------

function botBid(g, p) {
  const hand = g.hands[p];
  let points = 0;
  for (let i = 0; i < hand.length; i++) {
    points = points + cardPoints(hand[i]); // total points in hand
  }
  let longest = 0;
  // find longest suit in hand
  for (let s = 0; s < SUITS.length; s++) {
    let count = 0;
    for (let i = 0; i < hand.length; i++) {
      if (hand[i].suit === SUITS[s]) count++;
    }
    if (count > longest) longest = count;
  }
  // strength is the sum of points (cardPoints) and the longest suit
  const strength = points + longest;

  // The highest bid this hand is willing to make.
  // Typical hands have strength 2 to 6, so we add 2 to turn it into a bid size
  // (strength 6 -> up to 8, strength 7 -> up to 9, and so on).
  const wantedBid = strength + 2;

  let minimum = 8;
  // if the current high bid is 8 or more, the bot must bid at least one higher than that.
  if (g.highBid >= 8) {
    minimum = g.highBid + 1;
  }
  // place a bid when the minimum legal bid is less than or equal to the wanted bid
  // and less than or equal to 13, otherwise pass
  if (minimum <= wantedBid && minimum <= 13) {
    placeBid(g, p, minimum);
  } else {
    placeBid(g, p, 0); // pass
  }
}

// ---------- choosing the rang ----------

// Hide the lowest card of the suit the bot holds most of.
function botChooseRangCard(g, p) {
  const hand = g.hands[p];
  return lowestIndex(hand, longestSuit(hand), null);
}

// ---------- playing ----------

function botShouldReveal(g, p) {
  if (!canRevealRang(g, p)) return false;
  if (g.trick.length === 0) return false; // bots never reveal when leading
  const hand = g.hands[p];
  if (hasSuit(hand, g.ledSuit)) return false; // only when they cannot follow
  if (p === g.bidder) {
    return hasSuit(hand, g.rangSuit); // the bidder reveals to use a trump
  }
  if (teamOf(p) !== teamOf(g.bidder)) {
    return true; // defenders try to force the reveal
  }
  return false; // the bidder's partner does not know the rang
}

function botChooseCard(g, p) {
  const hand = g.hands[p];
  const sameTeamAsBidder = teamOf(p) === teamOf(g.bidder);

  // Leading the trick
  if (g.trick.length === 0) {
    if (sameTeamAsBidder) {
      return highestIndex(hand, null);
    }
    return highestIndex(hand, longestSuit(hand));
  }

  const led = g.ledSuit;
  const best = winningEntry(g);
  const partnerWinning = best.player === (p + 2) % 4;

  // Must follow suit
  if (hasSuit(hand, led)) {
    if (partnerWinning) { // partner is winning, so play the lowest card of the led suit
      return lowestIndex(hand, led, null);
    }
    let pick = -1;
    for (let i = 0; i < hand.length; i++) {
      if (hand[i].suit === led && beats(g, hand[i], best.card)) { // can beat the best card
        if (pick === -1 || hand[i].rank < hand[pick].rank) {
          pick = i;
        }
      }
    }
    if (pick !== -1) return pick;
    return lowestIndex(hand, led, null);
  }

  // Cannot follow suit. Which suit does this bot know to be the rang?
  let knownRang = null;
  if (g.rangRevealed || p === g.bidder) {
    knownRang = g.rangSuit;
  }

  // Use the smallest rang card that wins, unless the partner is already winning.
  if (g.rangRevealed && !partnerWinning) {
    let pick = -1;
    for (let i = 0; i < hand.length; i++) {
      if (hand[i].suit === g.rangSuit && beats(g, hand[i], best.card)) {
        if (pick === -1 || hand[i].rank < hand[pick].rank) {
          pick = i;
        }
      }
    }
    if (pick !== -1) return pick;
  }

  // Otherwise throw away the lowest card (not a rang card if possible).
  return lowestIndex(hand, null, knownRang);
}

// The bot's turn to play a card. It may also reveal the rang if it is allowed to.
function botTurn(g, p) {
  if (botShouldReveal(g, p)) {
    revealRang(g, p);
  }
  const index = botChooseCard(g, p);
  playCard(g, p, index);
}

// Lets the bots act until it is the human's turn (or a trick has just ended).
export function autoPlay(g) {
  let safety = 0;
  while (safety < 60) {
    safety++;
    if (g.phase === 'bidding' && g.bidTurn !== 0) { // bid when it is the bot's turn to bid
      botBid(g, g.bidTurn);
    } else if (g.phase === 'choosingRang' && g.bidder !== 0) { // choose the rang when it is the bot's turn to choose
      chooseRang(g, g.bidder, botChooseRangCard(g, g.bidder));
    } else if (g.phase === 'playing' && g.turn !== 0) { // play when it is the bot's turn to play
      botTurn(g, g.turn);
    } else {
      break;
    }
  }
}