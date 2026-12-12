// The questions the landing page plays, worked out by the course core's own checker from the
// kinds' own examples (build-from-tiles and keypad). A test works them again and compares, so
// they never drift. Regenerate by copying workPage's output for the same example ids.
export const WORKED_QUESTIONS: Record<'brackets' | 'signs' | 'chart' | 'words' | 'distance', unknown> = 
{
 "brackets": {
  "prompt": "Multiply out the bracket. Put a tile in each space so both sides are equal.",
  "line": "3(x + 4) = ? x + ?",
  "tiles": [
   "3",
   "4",
   "7",
   "12",
   "1"
  ],
  "copies": "one",
  "mistakes": [
   {
    "tiles": [
     "3",
     "4"
    ],
    "say": "The 3 outside multiplies both parts of the bracket: the $x$ and the 4."
   },
   {
    "tiles": [
     "3",
     "7"
    ],
    "say": "That adds 3 and 4. The 3 outside multiplies the 4."
   }
  ],
  "whyRight": "$3 \\times x$ is $3x$, and $3 \\times 4$ is $12$.",
  "worked": {
   "table": {
    "0.1": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "7"
    },
    "0.2": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "10"
    },
    "0.3": {
     "is": "right"
    },
    "0.4": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "4"
    },
    "1.0": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "7"
    },
    "1.2": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "11"
    },
    "1.3": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "16"
    },
    "1.4": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "5"
    },
    "2.0": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "10"
    },
    "2.1": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "11"
    },
    "2.3": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "19"
    },
    "2.4": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "8"
    },
    "3.0": {
     "is": "wrong",
     "at": {
      "x": "2"
     },
     "left": "18",
     "right": "27"
    },
    "3.1": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "16"
    },
    "3.2": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "19"
    },
    "3.4": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "13"
    },
    "4.0": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "4"
    },
    "4.1": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "5"
    },
    "4.2": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "8"
    },
    "4.3": {
     "is": "wrong",
     "at": {
      "x": "1"
     },
     "left": "15",
     "right": "13"
    }
   },
   "right": [
    "0.3"
   ]
  }
 },
 "signs": {
  "prompt": "Use every tile to build a line worth 14.",
  "line": "? ? ? ? ? = 14",
  "tiles": [
   "2",
   "3",
   "4",
   "+",
   "\\times"
  ],
  "copies": "one",
  "mistakes": [
   {
    "tiles": [
     "2",
     "\\times",
     "3",
     "+",
     "4"
    ],
    "say": "That makes 10. Multiplying comes before adding, so choose with care what gets multiplied."
   },
   {
    "tiles": [
     "4",
     "+",
     "2",
     "\\times",
     "3"
    ],
    "say": "That makes 10: the multiplying is done first, so it is $4 + 6$."
   }
  ],
  "whyRight": "Multiplying comes first: $3 \\times 4$ is 12, and 2 more makes 14.",
  "worked": {
   "table": {
    "0.3.1.4.2": {
     "is": "right"
    },
    "0.3.2.4.1": {
     "is": "right"
    },
    "0.4.1.3.2": {
     "is": "wrong",
     "at": {},
     "left": "10",
     "right": "14"
    },
    "0.4.2.3.1": {
     "is": "wrong",
     "at": {},
     "left": "11",
     "right": "14"
    },
    "1.3.0.4.2": {
     "is": "wrong",
     "at": {},
     "left": "11",
     "right": "14"
    },
    "1.3.2.4.0": {
     "is": "wrong",
     "at": {},
     "left": "11",
     "right": "14"
    },
    "1.4.0.3.2": {
     "is": "wrong",
     "at": {},
     "left": "10",
     "right": "14"
    },
    "1.4.2.3.0": {
     "is": "right"
    },
    "2.3.0.4.1": {
     "is": "wrong",
     "at": {},
     "left": "10",
     "right": "14"
    },
    "2.3.1.4.0": {
     "is": "wrong",
     "at": {},
     "left": "10",
     "right": "14"
    },
    "2.4.0.3.1": {
     "is": "wrong",
     "at": {},
     "left": "11",
     "right": "14"
    },
    "2.4.1.3.0": {
     "is": "right"
    }
   },
   "right": [
    "0.3.1.4.2",
    "0.3.2.4.1",
    "1.4.2.3.0",
    "2.4.1.3.0"
   ]
  }
 },
 "chart": {
  "prompt": "A stall sold cups of tea on four days. Build the total for its two busiest days.",
  "line": "? + ? = 41",
  "tiles": [
   "12",
   "18",
   "23",
   "9"
  ],
  "copies": "one",
  "mistakes": [
   {
    "tiles": [
     "12",
     "23"
    ],
    "say": "Monday was not one of the two busiest days. Look for the two tallest bars."
   }
  ],
  "whyRight": "The two tallest bars are Tuesday and Wednesday: $18 + 23 = 41$.",
  "figure": {
   "type": "bars",
   "title": "Cups of tea sold",
   "unit": "cups",
   "bars": [
    {
     "label": "Mon",
     "value": 12
    },
    {
     "label": "Tue",
     "value": 18
    },
    {
     "label": "Wed",
     "value": 23
    },
    {
     "label": "Thu",
     "value": 9
    }
   ]
  },
  "worked": {
   "table": {
    "0.1": {
     "is": "wrong",
     "at": {},
     "left": "30",
     "right": "41"
    },
    "0.2": {
     "is": "wrong",
     "at": {},
     "left": "35",
     "right": "41"
    },
    "0.3": {
     "is": "wrong",
     "at": {},
     "left": "21",
     "right": "41"
    },
    "1.0": {
     "is": "wrong",
     "at": {},
     "left": "30",
     "right": "41"
    },
    "1.2": {
     "is": "right"
    },
    "1.3": {
     "is": "wrong",
     "at": {},
     "left": "27",
     "right": "41"
    },
    "2.0": {
     "is": "wrong",
     "at": {},
     "left": "35",
     "right": "41"
    },
    "2.1": {
     "is": "right"
    },
    "2.3": {
     "is": "wrong",
     "at": {},
     "left": "32",
     "right": "41"
    },
    "3.0": {
     "is": "wrong",
     "at": {},
     "left": "21",
     "right": "41"
    },
    "3.1": {
     "is": "wrong",
     "at": {},
     "left": "27",
     "right": "41"
    },
    "3.2": {
     "is": "wrong",
     "at": {},
     "left": "32",
     "right": "41"
    }
   },
   "right": [
    "1.2",
    "2.1"
   ]
  }
 },
 "words": {
  "prompt": "Build \"three more than twice a number $n$\".",
  "line": "? ? ? ?",
  "equalTo": "2n + 3",
  "tiles": [
   "2",
   "n",
   "+",
   "3",
   "-"
  ],
  "copies": "one",
  "mistakes": [
   {
    "tiles": [
     "3",
     "n",
     "+",
     "2"
    ],
    "say": "That is two more than three times the number. Which number is doubled?"
   },
   {
    "tiles": [
     "2",
     "n",
     "-",
     "3"
    ],
    "say": "That is three less than twice the number. \"More than\" adds."
   }
  ],
  "whyRight": "Twice the number is $2n$, and three more is $2n + 3$.",
  "worked": {
   "table": {
    "0.1.2.3": {
     "is": "right"
    },
    "0.1.4.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "0.2.1.3": {
     "is": "wrong",
     "at": {
      "n": "2"
     },
     "left": "8",
     "right": "7"
    },
    "0.2.3.1": {
     "is": "wrong",
     "at": {
      "n": "2"
     },
     "left": "8",
     "right": "7"
    },
    "0.2.4.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "0.2.4.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "0.4.1.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "0.4.2.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "0.4.2.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "0.4.3.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "1.0.2.3": {
     "is": "right"
    },
    "1.0.4.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "1.2.4.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "1.2.4.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    },
    "1.3.2.0": {
     "is": "wrong",
     "at": {
      "n": "2"
     },
     "left": "8",
     "right": "7"
    },
    "1.3.4.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "1.4.2.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "1.4.2.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    },
    "2.0.1.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "6",
     "right": "5"
    },
    "2.0.4.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "2.0.4.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "2.1.4.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "2.1.4.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    },
    "2.3.1.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "6",
     "right": "5"
    },
    "2.3.4.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "2.3.4.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "2",
     "right": "5"
    },
    "2.4.0.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    },
    "2.4.1.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    },
    "2.4.1.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-3",
     "right": "5"
    },
    "2.4.3.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-3",
     "right": "5"
    },
    "3.1.2.0": {
     "is": "wrong",
     "at": {
      "n": "2"
     },
     "left": "8",
     "right": "7"
    },
    "3.1.4.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "3.2.0.1": {
     "is": "right"
    },
    "3.2.1.0": {
     "is": "right"
    },
    "3.2.4.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "3.2.4.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "2",
     "right": "5"
    },
    "3.4.0.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "3.4.1.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "3.4.2.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "3.4.2.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "2",
     "right": "5"
    },
    "4.0.1.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-6",
     "right": "5"
    },
    "4.0.2.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "4.0.2.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "4.1.2.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "1",
     "right": "5"
    },
    "4.1.2.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "2",
     "right": "5"
    },
    "4.2.0.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    },
    "4.2.1.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    },
    "4.2.1.3": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-3",
     "right": "5"
    },
    "4.2.3.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-3",
     "right": "5"
    },
    "4.3.1.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-6",
     "right": "5"
    },
    "4.3.2.0": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-1",
     "right": "5"
    },
    "4.3.2.1": {
     "is": "wrong",
     "at": {
      "n": "1"
     },
     "left": "-2",
     "right": "5"
    }
   },
   "right": [
    "0.1.2.3",
    "1.0.2.3",
    "3.2.0.1",
    "3.2.1.0"
   ]
  }
 },
 "distance": {
  "prompt": "A cyclist rides 12 km every hour. How far have they gone after $t$ hours?",
  "before": "d =",
  "after": "\\text{km}",
  "sameAs": "12t",
  "form": "any",
  "mistakes": [
   {
    "entry": "12 + t",
    "say": "That adds the hours to the speed. Each hour adds another 12 km."
   }
  ],
  "whyRight": "12 km for each of $t$ hours is $12 \\times t$ km.",
  "worked": {
   "target": [
    "1",
    "2",
    "t"
   ],
   "shown": [
    "1",
    "2",
    "t"
   ],
   "letters": [
    "t"
   ],
   "pad": "expressions"
  }
 }
}
