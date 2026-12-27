---
subject: code
topics: sql|database
---

# SQL

W3Schools has a page for each under "SQL". Use one small table all through (four to six rows of `songs`, with a name, an artist, a year and the plays), and put it on every page that asks about it. Work every answer out from those rows.

One new thing a lesson. The learner runs a small radio station, and each lesson answers a question it really has. They read which rows a finished query gives before they write one.

## Part 1: Ask a table
1. Show Me. `SELECT name FROM songs`, then two columns. Trap: a column that is not in the table. (SQL Select)
2. Only These. `WHERE year > 2000`, then text in single quotes. Trap: 2000 itself is left out. (SQL Where)
3. In Order. `ORDER BY plays`, then `DESC`. Trap: smallest first when nothing is said. (SQL Order By)
4. Just the Top. `LIMIT 3` after `ORDER BY`. Trap: `LIMIT` alone is not the top three. (SQL Select Top)
5. Both, Either. `AND`, `OR`. Trap: "songs by Ana and Ben" needs `OR`. (SQL And, Or)
6. Count and Add. `COUNT(*)`, `SUM(plays)`: many rows become one. Alone first, then with one `WHERE`. (SQL Count, Sum)
7. In Groups. `GROUP BY artist`: one row for each. Trap: a row for each song. (SQL Group By)
8. The Whole Question. The station's top artists: `SELECT`, `FROM`, `WHERE`, `GROUP BY`, `ORDER BY`, `LIMIT`, in that order.

The last lesson of a course, short or long, puts every part met so far into one query. They fill it, mend one that gives the wrong rows, and work out from the table which rows come out. Ordering ready-made pieces is not enough: their first words give the order away.

## Part 2: More tables, and changing them
1. Why Two Tables. A key that points at another row. (SQL Primary Key, Foreign Key)
2. Put Them Together. `INNER JOIN ... ON`. (SQL Joins)
3. Keep the Lonely Ones. `LEFT JOIN`. (SQL Left Join)
4. Add, Change, Remove. `INSERT`, `UPDATE`, `DELETE`. Trap: no `WHERE`. (SQL Update, Delete)
5. Make a Table. `CREATE TABLE`, types. (SQL Create Table)

A lesson each, when they are asked for: `LIKE 'a%'`, `IS NULL` (never `= NULL`), `HAVING` for a total. (SQL Like, Null Values, Having)
