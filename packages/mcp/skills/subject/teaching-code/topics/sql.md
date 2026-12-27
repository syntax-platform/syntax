---
subject: code
topics: sql|database
---

# SQL

Lesson 1 is the opening: what a table is, what this course will teach, then one SELECT. It is not a lesson named Choosing Columns.

SQL has no write-code. They read which rows a finished query gives, then fill gaps or choose. The last lesson is fill-gaps on the whole query, not a blank page.

W3Schools has a page for each under "SQL". Use one small table all through (four to six rows of `songs`, with a name, an artist, a year and the plays), and put it on every page that asks about it. Work every answer out from those rows.

One new thing a lesson. The learner runs a small radio station, and each lesson answers a question it really has. They read which rows a finished query gives before they write one.

## Part 1: Ask a table
1. Choosing Columns. `SELECT name FROM songs`, then two columns. Common mistake: a column that is not in the table. (SQL Select)
2. Filtering Rows. `WHERE year > 2000`, then text in single quotes. Common mistake: 2000 itself is left out. (SQL Where)
3. Sorting Rows. `ORDER BY plays`, then `DESC`. Common mistake: smallest first when nothing is said. (SQL Order By)
4. Finding the Top Three. `LIMIT 3` after `ORDER BY`. Common mistake: `LIMIT` alone is not the top three. (SQL Select Top)
5. Combining Conditions. `AND`, `OR`. Common mistake: "songs by Ana and Ben" needs `OR`. (SQL And, Or)
6. Counting and Adding Up. `COUNT(*)`, `SUM(plays)`: many rows become one. Alone first, then with one `WHERE`. (SQL Count, Sum)
7. Grouping Rows. `GROUP BY artist`: one row for each. Common mistake: a row for each song. (SQL Group By)
8. Finding the Top Artists. The station's top artists: `SELECT`, `FROM`, `WHERE`, `GROUP BY`, `ORDER BY`, `LIMIT`, in that order.

The last lesson of a course, short or long, puts every part met so far into one query. They fill it, mend one that gives the wrong rows, and work out from the table which rows come out. Ordering ready-made pieces is not enough: their first words give the order away.

## Part 2: More tables, and changing them
1. Linking Two Tables. A key that points at another row. (SQL Primary Key, Foreign Key)
2. Joining Tables. `INNER JOIN ... ON`. (SQL Joins)
3. Keeping Rows Without a Match. `LEFT JOIN`. (SQL Left Join)
4. Changing the Data. `INSERT`, `UPDATE`, `DELETE`. Common mistake: no `WHERE`. (SQL Update, Delete)
5. Creating a Table. `CREATE TABLE`, types. (SQL Create Table)

A lesson each, when they are asked for: `LIKE 'a%'`, `IS NULL` (never `= NULL`), `HAVING` for a total. (SQL Like, Null Values, Having)
