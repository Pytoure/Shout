// Valence de chaque émotion (de -3 à +2), partagée par le classement et le GEM.
const EMOTION_SCORES = {
  amour: 2, joie: 2, humour: 2, surprise: 1, calme: 1, autre: 0,
  neutre: 0, mitige: 0, flou: 0, fatigue: -1,
  nostalgie: -1, stress: -1, jalousie: -1,
  tristesse: -2, coeur_brise: -2, solitude: -2, colere: -2, peur: -2, degout: -2,
  depression: -3,
};

const scoreOf = (emotion) => EMOTION_SCORES[emotion] ?? 0;
const isHeavy = (emotion) => scoreOf(emotion) <= -2;

module.exports = { EMOTION_SCORES, scoreOf, isHeavy };
