# A whole plan

The goal is to find the mistake on a receipt with two discounts.

```json
{
  "subject": "maths",
  "topic": "percentages",
  "level": "middle-school",
  "learner": "knows fractions, and gets lost when a price changes twice",
  "name": "Discounts and Percentages",
  "goal": "find the mistake on a receipt with two discounts",
  "lessons": [
    {
      "name": "Taking 10% Off a Price",
      "can": "check a receipt that takes 10% off a £50 coat",
      "by": "take-hold: cut a £50 bar into ten equal parts and take one away",
      "asks": "Why is 10% of £50 only £5?",
      "teach": "Per cent means out of every hundred. 10 out of every 100 is one part in ten, and one tenth of £50 is £5.",
      "trap": "takes £10 off for 10% whatever the price, and answers £40 in place of £45",
      "words": [{ "word": "per cent", "means": "out of every hundred" }, { "word": "discount", "means": "the part of the price you don't pay" }]
    },
    {
      "name": "Any Percentage of a Price",
      "can": "find 30% or 5% of a price from 10% of it",
      "by": "take-hold: colour parts of a bar of ten until 30% is coloured",
      "asks": "How does knowing 10% give you 30%?",
      "teach": "30% is three lots of 10%, so find 10% and multiply by three. 5% is half of 10%.",
      "trap": "reads 30% as £30, and answers £30 for 30% of £50",
      "words": []
    },
    {
      "name": "Paying What Is Left",
      "can": "find a sale price in one step from the percentage left",
      "by": "take-hold: colour the part of a £50 bar that is left after 20% off",
      "asks": "Why does 20% off leave 80% of the price?",
      "teach": "The whole price is 100%. If 20% of it goes, 80% is left, and that is what you pay.",
      "trap": "stops at the discount, and answers £10 in place of £40",
      "words": []
    },
    {
      "name": "A Discount on a Sale Price",
      "can": "take a second discount off a price that is already lower",
      "by": "keypad: take half off £80, then half off again, and say what is left",
      "asks": "Why doesn't half off and then half off again make it free?",
      "teach": "The second half is half of £40, because £40 is the price now. So £20 is left.",
      "trap": "adds the two discounts to 100%, and answers £0 in place of £20",
      "words": []
    },
    {
      "name": "Checking a Receipt",
      "can": "find the mistake on a receipt with two discounts",
      "by": "keypad: work out 20% off and then 10% off £100, and compare it with the receipt",
      "asks": "Why is 20% off and then 10% off not 30% off?",
      "teach": "The second discount is taken from a price that is already lower, so it takes off less: £8, not £10.",
      "trap": "adds the discounts to 30%, and answers £70 in place of £72",
      "words": []
    }
  ],
  "later": ["Finding the Original Price"]
}
```

Lesson 1 is the opening, and its try already checks a receipt with one easy discount. Each lesson after it makes the receipt harder by one thing: any percentage, paying what is left, a second discount. Lesson 4 is where the surprise is, and lesson 5 is the goal, alone. Finding the original price is in `later`, because checking a receipt never needs it.
