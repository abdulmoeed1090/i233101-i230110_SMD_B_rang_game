// CardView.js
// Draws ONE playing card. It is used for your hand and for the cards on the table.
//
// props:
//   card     - { suit, rank }
//   faceDown - true to show the back of the card
//   small    - true for the smaller size used on the table
//   dimmed   - true to fade the card (a card you are not allowed to play)
//   onPress  - function called when the card is tapped

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { rankLabel, SUIT_SYMBOL } from './gameLogic';

export default function CardView(props) {
  let width = 46;
  let height = 66;
  if (props.small) {
    width = 40;
    height = 58;
  }

  if (props.faceDown) {
    return (
      <View style={[styles.card, styles.back, { width: width, height: height }]}>
        <Text style={styles.backText}>R</Text>
      </View>
    );
  }

  const card = props.card;
  let color = '#1f1f1f';
  if (card.suit === 'H' || card.suit === 'D') {
    color = '#b3261e';
  }

  return (
    <TouchableOpacity
      onPress={props.onPress}
      disabled={!props.onPress}
      style={[
        styles.card,
        { width: width, height: height },
        props.dimmed ? styles.dimmed : null,
      ]}
    >
      <Text style={[styles.rank, { color: color }]}>{rankLabel(card.rank)}</Text>
      <Text style={[styles.suit, { color: color }]}>{SUIT_SYMBOL[card.suit]}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fffdf6',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#cfc7ae',
    margin: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rank: {
    fontSize: 17,
    fontWeight: 'bold',
  },
  suit: {
    fontSize: 22,
  },
  dimmed: {
    opacity: 0.35,
  },
  back: {
    backgroundColor: '#7a1f2b',
    borderColor: '#e0b45a',
    borderWidth: 2,
  },
  backText: {
    color: '#e0b45a',
    fontSize: 20,
    fontWeight: 'bold',
  },
});
