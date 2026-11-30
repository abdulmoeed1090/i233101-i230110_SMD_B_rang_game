// App.js
// The screens and buttons of the game. The rules are in gameLogic.js and the
// computer players are in botLogic.js. This file only:
//   1. keeps the game in state,
//   2. shows it on the screen,
//   3. calls the rule functions when the player taps something.

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import CardView from './CardView';
import {
  SUIT_SYMBOL,
  SUIT_NAME,
  PLAYER_NAMES,
  MIN_BID,
  MAX_BID,
  newHand,
  copyGame,
  placeBid,
  chooseRang,
  playCard,
  revealRang,
  canRevealRang,
  nextTrick,
  hasSuit,
} from './gameLogic';
import { autoPlay } from './botLogic';
import { saveResult, loadHistory } from './firebase';

// ---------- small reusable pieces ----------

function AppButton(props) {
  return (
    <TouchableOpacity
      onPress={props.onPress}
      disabled={props.disabled}
      style={[
        styles.button,
        props.light ? styles.buttonLight : null,
        props.disabled ? styles.buttonDisabled : null,
      ]}
    >
      <Text style={[styles.buttonText, props.light ? styles.buttonTextLight : null]}>
        {props.title}
      </Text>
    </TouchableOpacity>
  );
}

// Shows one computer player above the table.
function SeatChip(props) {
  return (
    <View style={[styles.seat, props.active ? styles.seatActive : null]}>
      <Text style={styles.seatName}>{props.name}</Text>
      <Text style={styles.seatInfo}>{props.cards} cards</Text>
      <Text style={styles.seatInfo}>{props.status}</Text>
    </View>
  );
}

// One place on the table where a player's card lands.
function TrickSlot(props) {
  return (
    <View style={[styles.slot, props.position]}>
      {props.card ? (
        <CardView card={props.card} small={true} />
      ) : (
        <View style={styles.emptySlot} />
      )}
      <Text style={[styles.slotLabel, props.winner ? styles.slotLabelWinner : null]}>
        {props.label}
      </Text>
    </View>
  );
}

// ---------- the app ----------

export default function App() {
  const [screen, setScreen] = useState('home'); // 'home' or 'game'
  const [game, setGame] = useState(null);
  const [matchScore, setMatchScore] = useState([0, 0]); // hands won: [you, opponents]
  const [error, setError] = useState('');
  const [history, setHistory] = useState([]); // results loaded from Firebase
  const [historyMessage, setHistoryMessage] = useState('');

  // ----- actions -----

  // Loads the saved results from Firebase and shows the history screen.
  async function openHistory() {
    setHistory([]);
    setHistoryMessage('Loading...');
    setScreen('history');
    const result = await loadHistory();
    if (result === null) {
      setHistoryMessage('Could not load the history. Check your internet and Firebase setup.');
    } else if (result.length === 0) {
      setHistoryMessage('No games saved yet. Finish a hand first.');
    } else {
      setHistory(result);
      setHistoryMessage('');
    }
  }

  function startNewHand() {
    const g = newHand();
    autoPlay(g);
    setGame(g);
    setError('');
    setScreen('game');
  }

  function restartMatch() {
    setMatchScore([0, 0]);
    startNewHand();
  }

  // Saves the new game object. If the hand just ended, update the match score.
  function saveGame(g) {
    if (g.phase === 'handOver' && game.phase !== 'handOver') {
      const newScore = [matchScore[0], matchScore[1]];
      newScore[g.winnerTeam] = newScore[g.winnerTeam] + 1;
      setMatchScore(newScore);

      // Save this finished hand in Firebase (errors are handled inside saveResult)
      let winnerName = 'Opponents';
      if (g.winnerTeam === 0) {
        winnerName = 'You';
      }
      saveResult({
        bidder: PLAYER_NAMES[g.bidder],
        bid: g.highBid,
        yourTricks: g.teamTricks[0],
        opponentTricks: g.teamTricks[1],
        winner: winnerName,
      });
    }
    setGame(g);
  }

  function handleBid(amount) {
    const g = copyGame(game);
    const problem = placeBid(g, 0, amount);
    if (problem !== '') { // invalid bid
      setError(problem);
      return;
    }
    setError('');
    autoPlay(g); // the three bots bid / play until it is your turn again
    saveGame(g);
  }

  function handleCardPress(index) {
    if (game.phase === 'bidding') {
      setError('Place your bid or pass first.');
      return;
    }
    const g = copyGame(game);
    let problem = '';
    if (g.phase === 'choosingRang') {
      problem = chooseRang(g, 0, index);
    } else {
      problem = playCard(g, 0, index);
    }
    if (problem !== '') {
      setError(problem);
      return;
    }
    setError('');
    autoPlay(g);
    saveGame(g);
  }

  function handleReveal() {
    const g = copyGame(game);
    const problem = revealRang(g, 0);
    if (problem !== '') {
      setError(problem);
      return;
    }
    setError('');
    saveGame(g);
  }

  function handleContinue() {
    const g = copyGame(game);
    const problem = nextTrick(g);
    if (problem !== '') {
      setError(problem);
      return;
    }
    setError('');
    autoPlay(g);
    saveGame(g);
  }

  // ----- home screen -----

  if (screen === 'home') {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.homeContent}>
          <Text style={styles.title}>Rang</Text>
          <Text style={styles.subtitle}>The four-player trick-taking card game</Text>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>How to play</Text>
            <Text style={styles.rule}>You and Partner play against West and East.</Text>
            <Text style={styles.rule}>Each player first gets 5 cards. Bid how many of the 13 tricks your team will win (8 to 13), or pass.</Text>
            <Text style={styles.rule}>The bidder hides one card face down. Its suit is the secret rang (trump).</Text>
            <Text style={styles.rule}>Follow the suit that was led if you can. The highest card of that suit wins the trick.</Text>
            <Text style={styles.rule}>The rang can be revealed by the bidder, or by anyone who cannot follow suit. After that, any rang card beats every other suit.</Text>
            <Text style={styles.rule}>After the reveal, tricks wait in the middle until one player wins two in a row and takes them all.</Text>
            <Text style={styles.rule}>The bidding team wins if it takes at least as many tricks as it bid.</Text>
          </View>

          <Text style={styles.score}>
            Hands won: You {matchScore[0]} - Opponents {matchScore[1]}
          </Text>
          <AppButton title="Deal a new hand" onPress={startNewHand} />
          <AppButton title="Game history" light={true} onPress={openHistory} />
        </ScrollView>
      </View>
    );
  }

  // ----- history screen -----

  if (screen === 'history') {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.homeContent}>
          <Text style={styles.title}>History</Text>
          <Text style={styles.subtitle}>Your finished hands</Text>

          {historyMessage !== '' ? <Text style={styles.score}>{historyMessage}</Text> : null}

          {history.map(function (item, index) {
            const date = new Date(item.playedAt).toLocaleString();
            return (
              <View key={index} style={styles.historyItem}>
                <Text style={styles.historyWinner}>
                  {item.winner === 'You' ? 'You won' : 'Opponents won'}
                </Text>
                <Text style={styles.rule}>
                  Bid {item.bid} by {item.bidder}
                </Text>
                <Text style={styles.rule}>
                  Tricks: You {item.yourTricks} - Opponents {item.opponentTricks}
                </Text>
                <Text style={styles.historyDate}>{date}</Text>
              </View>
            );
          })}

          <AppButton title="Back to menu" onPress={function () { setScreen('home'); }} />
        </ScrollView>
      </View>
    );
  }

  // ----- game screen -----

  const g = game;
  const myHand = g.hands[0];
  const bidTeam = g.bidder % 2;

  // What does the player know about the rang?
  let rangText = 'Rang: not chosen yet';
  if (g.phase !== 'bidding' && g.phase !== 'choosingRang') {
    if (g.rangRevealed) {
      rangText = 'Rang: ' + SUIT_SYMBOL[g.rangSuit] + ' ' + SUIT_NAME[g.rangSuit] + ' (revealed)';
    } else if (g.bidder === 0) {
      rangText = 'Rang: ' + SUIT_SYMBOL[g.rangSuit] + ' ' + SUIT_NAME[g.rangSuit] + ' (hidden from the others)';
    } else {
      rangText = 'Rang: hidden';
    }
  }

  // A short instruction for the player
  let hint = '';
  if (g.phase === 'bidding') {
    hint = 'Look at your 5 cards, then bid 8 to 13 tricks or pass.';
  } else if (g.phase === 'choosingRang') {
    hint = 'You won the bid. Tap one card to place it face down. Its suit becomes the rang.';
  } else if (g.phase === 'trickDone') {
    hint = 'Trick finished. Press Continue.';
  } else if (g.phase === 'playing') {
    if (g.turn === 0) {
      if (g.trick.length === 0) {
        hint = 'You lead. Play any card.';
      } else if (hasSuit(myHand, g.ledSuit)) {
        hint = 'Follow suit: play a ' + SUIT_NAME[g.ledSuit] + ' card.';
      } else if (!g.rangRevealed) {
        hint = 'You have no ' + SUIT_NAME[g.ledSuit] + '. Play any card, or reveal the rang first.';
      } else {
        hint = 'You have no ' + SUIT_NAME[g.ledSuit] + '. Play any card.';
      }
    } else {
      hint = PLAYER_NAMES[g.turn] + ' is playing...';
    }
  }

  // Which cards should look unavailable?
  function isDimmed(card) {
    if (g.phase === 'playing' && g.turn === 0 && g.trick.length > 0) {
      return hasSuit(myHand, g.ledSuit) && card.suit !== g.ledSuit;
    }
    return false;
  }

  // Finds the card a player has put on the table (or null)
  function tableCard(player) {
    for (let i = 0; i < g.trick.length; i++) {
      if (g.trick[i].player === player) {
        return g.trick[i].card;
      }
    }
    return null;
  }

  function isWinner(player) {
    return g.phase === 'trickDone' && g.trickWinner === player;
  }

  // Text under each computer player
  function seatStatus(player) {
    if (g.phase === 'bidding') {
      if (g.bids[player] === 0) return 'Pass';
      if (g.bids[player] !== null) return 'Bid ' + g.bids[player];
      return 'Waiting';
    }
    if (player === g.bidder) return 'Bidder (' + g.highBid + ')';
    return '';
  }

  const yourTricks = g.teamTricks[0];
  const theirTricks = g.teamTricks[1];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.gameContent}>
        {/* header */}
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Rang</Text>
          <Text style={styles.headerScore}>
            Hands won  You {matchScore[0]} : {matchScore[1]} Opponents
          </Text>
        </View>

        {/* bid and rang */}
        <View style={styles.infoBar}>
          {g.bidder !== -1 && g.phase !== 'bidding' ? (
            <Text style={styles.infoText}>
              Bid {g.highBid} by {PLAYER_NAMES[g.bidder]}
              {bidTeam === 0 ? ' (your team)' : ' (opponents)'}
            </Text>
          ) : (
            <Text style={styles.infoText}>Bidding</Text>
          )}
          <Text style={styles.infoText}>{rangText}</Text>
          {g.phase !== 'bidding' && g.phase !== 'choosingRang' ? (
            <Text style={styles.infoText}>
              Trick {g.trickNumber} of 13 | Your team {yourTricks} | Opponents {theirTricks} | Middle pile {g.pile}
            </Text>
          ) : null}
        </View>

        {/* the three computer players */}
        <View style={styles.seatRow}>
          <SeatChip name="West" cards={g.hands[1].length} status={seatStatus(1)} active={g.phase === 'playing' && g.turn === 1} />
          <SeatChip name="Partner" cards={g.hands[2].length} status={seatStatus(2)} active={g.phase === 'playing' && g.turn === 2} />
          <SeatChip name="East" cards={g.hands[3].length} status={seatStatus(3)} active={g.phase === 'playing' && g.turn === 3} />
        </View>

        {/* the table */}
        <View style={styles.table}>
          <TrickSlot position={styles.slotTop} card={tableCard(2)} label="Partner" winner={isWinner(2)} />
          <TrickSlot position={styles.slotLeft} card={tableCard(1)} label="West" winner={isWinner(1)} />
          <TrickSlot position={styles.slotRight} card={tableCard(3)} label="East" winner={isWinner(3)} />
          <TrickSlot position={styles.slotBottom} card={tableCard(0)} label="You" winner={isWinner(0)} />
        </View>

        {/* messages */}
        <View style={styles.messageBox}>
          {g.log.map(function (line, index) {
            return (
              <Text key={index} style={styles.logLine}>
                {line}
              </Text>
            );
          })}
        </View>
        {error !== '' ? <Text style={styles.error}>{error}</Text> : null}
        {hint !== '' && g.phase !== 'handOver' ? <Text style={styles.hint}>{hint}</Text> : null}

        {/* buttons for the current phase */}
        {g.phase === 'bidding' && g.bidTurn === 0 ? (
          <View style={styles.bidRow}>
            <AppButton title="Pass" light={true} onPress={function () { handleBid(0); }} />
            {[8, 9, 10, 11, 12, 13].map(function (amount) {
              return (
                <AppButton
                  key={amount}
                  title={String(amount)}
                  disabled={amount <= g.highBid || amount < MIN_BID || amount > MAX_BID}
                  onPress={function () { handleBid(amount); }}
                />
              );
            })}
          </View>
        ) : null}

        {g.phase === 'playing' && canRevealRang(g, 0) ? (
          <AppButton title="Reveal the rang" light={true} onPress={handleReveal} />
        ) : null}

        {g.phase === 'trickDone' ? <AppButton title="Continue" onPress={handleContinue} /> : null}

        {g.phase === 'handOver' ? (
          <View style={styles.resultBox}>
            <Text style={styles.resultText}>{g.resultText}</Text>
            <AppButton title="Deal the next hand" onPress={startNewHand} />
            <AppButton title="Restart match" light={true} onPress={restartMatch} />
            <AppButton title="Back to menu" light={true} onPress={function () { setScreen('home'); }} />
          </View>
        ) : null}

        {/* your hand */}
        <Text style={styles.handLabel}>
          Your hand ({myHand.length} cards)
          {g.bidder === 0 && g.phase !== 'bidding' ? '  - you are the bidder' : ''}
        </Text>
        <View style={styles.hand}>
          {myHand.map(function (card, index) {
            return (
              <CardView
                key={card.suit + card.rank}
                card={card}
                dimmed={isDimmed(card)}
                onPress={function () { handleCardPress(index); }}
              />
            );
          })}
        </View>

        {g.phase !== 'handOver' ? (
          <AppButton title="Menu" light={true} onPress={function () { setScreen('home'); }} />
        ) : null}
      </ScrollView>
    </View>
  );
}

// ---------- styles ----------
// Palette: felt green, brass and claret red, like a card-room table.

const FELT = '#0f3d2e';
const FELT_DARK = '#0a2c21';
const BRASS = '#e0b45a';
const CLARET = '#7a1f2b';
const IVORY = '#fffdf6';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: FELT,
    paddingTop: 40,
  },
  homeContent: {
    padding: 20,
    alignItems: 'center',
  },
  gameContent: {
    padding: 12,
    paddingBottom: 40,
  },
  title: {
    fontSize: 54,
    fontWeight: 'bold',
    color: BRASS,
    marginTop: 10,
  },
  subtitle: {
    fontSize: 16,
    color: IVORY,
    marginBottom: 18,
  },
  panel: {
    backgroundColor: FELT_DARK,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BRASS,
    padding: 14,
    marginBottom: 16,
    width: '100%',
  },
  panelTitle: {
    color: BRASS,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  rule: {
    color: IVORY,
    fontSize: 14,
    marginBottom: 6,
    lineHeight: 20,
  },
  score: {
    color: IVORY,
    fontSize: 16,
    marginBottom: 12,
  },
  button: {
    backgroundColor: BRASS,
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 10,
    margin: 4,
    alignItems: 'center',
  },
  buttonLight: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: BRASS,
  },
  buttonDisabled: {
    opacity: 0.3,
  },
  buttonText: {
    color: FELT_DARK,
    fontSize: 16,
    fontWeight: 'bold',
  },
  buttonTextLight: {
    color: BRASS,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerTitle: {
    color: BRASS,
    fontSize: 26,
    fontWeight: 'bold',
  },
  headerScore: {
    color: IVORY,
    fontSize: 13,
  },
  infoBar: {
    backgroundColor: FELT_DARK,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  infoText: {
    color: IVORY,
    fontSize: 13,
    marginBottom: 2,
  },
  seatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  seat: {
    flex: 1,
    backgroundColor: FELT_DARK,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: FELT_DARK,
    padding: 8,
    margin: 3,
    alignItems: 'center',
  },
  seatActive: {
    borderColor: BRASS,
  },
  seatName: {
    color: BRASS,
    fontWeight: 'bold',
    fontSize: 14,
  },
  seatInfo: {
    color: IVORY,
    fontSize: 12,
  },
  table: {
    height: 250,
    backgroundColor: '#14513d',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: BRASS,
    marginBottom: 8,
  },
  slot: {
    position: 'absolute',
    width: 60,
    alignItems: 'center',
  },
  slotTop: {
    top: 8,
    left: '50%',
    marginLeft: -30,
  },
  slotLeft: {
    top: 90,
    left: 14,
  },
  slotRight: {
    top: 90,
    right: 14,
  },
  slotBottom: {
    bottom: 8,
    left: '50%',
    marginLeft: -30,
  },
  emptySlot: {
    width: 40,
    height: 58,
    margin: 2,
    borderRadius: 7,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#3c7a63',
  },
  slotLabel: {
    color: IVORY,
    fontSize: 11,
  },
  slotLabelWinner: {
    color: BRASS,
    fontWeight: 'bold',
  },
  messageBox: {
    backgroundColor: FELT_DARK,
    borderRadius: 10,
    padding: 10,
    minHeight: 50,
  },
  logLine: {
    color: IVORY,
    fontSize: 13,
    marginBottom: 2,
  },
  error: {
    color: '#ffb4ab',
    backgroundColor: CLARET,
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
    fontSize: 14,
  },
  hint: {
    color: BRASS,
    fontSize: 14,
    marginVertical: 8,
  },
  bidRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  resultBox: {
    backgroundColor: FELT_DARK,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BRASS,
    padding: 12,
    marginTop: 8,
  },
  resultText: {
    color: IVORY,
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 8,
    textAlign: 'center',
  },
  historyItem: {
    backgroundColor: FELT_DARK,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BRASS,
    padding: 12,
    marginBottom: 10,
    width: '100%',
  },
  historyWinner: {
    color: BRASS,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  historyDate: {
    color: '#9fc4b4',
    fontSize: 12,
    marginTop: 2,
  },
  handLabel: {
    color: IVORY,
    fontSize: 14,
    marginTop: 12,
    marginBottom: 4,
  },
  hand: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
});