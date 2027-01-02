import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { LessonWords } from '../lesson/parts/core/LessonWords'
import { holdMarks, lessonSource } from '../lesson/parts/core/lessonMarkdown'

afterEach(cleanup)

const FABRIC = `What Is a Fabric Mod?
Java is the programming language Minecraft Java Edition is built with. When you write a mod, you write Java instructions that run alongside the game.

Fabric is a lightweight mod loader that connects your Java code to Minecraft 1.21.1. Plain files like textures only change how things look, while Java code lets your mod actually do things.

Here is the smallest Java program you will run:

\`\`\`java
public class Main {
    public static void main(String[] args) {
        System.out.println("Loaded ruby_mod");
    }
}
\`\`\`

When Java runs this file, it shows Loaded ruby_mod on screen.`

describe('lesson markdown', () => {
  it('keeps program line numbers out of its printed output', () => {
    const { container } = render(<LessonWords text={'```python\nprint(1)\nprint(2)\n```\n\n**Output**\n\n```\n1\n2\n```\n\n```output\nDone\n```'} />)
    expect(screen.getAllByRole('group', { name: 'Program code' })).toHaveLength(1)
    expect(Array.from(container.querySelectorAll('pre'), block => block.textContent)).toEqual(['1\n2', 'Done'])
  })

  it('shows a price as a price, beside maths', () => {
    const { container } = render(<LessonWords text={'The \uFF04100 jacket goes up 20%, so $x = 1.2$. It costs \\$120.'} />)
    const shown = container.textContent!.replace(/\s/g, ' ')
    expect(shown).toContain('The $100 jacket goes up 20%')
    expect(shown).toContain('It costs $120.')
    expect(container.textContent).not.toMatch(/\uFF04/)
  })

  it('keeps an older page as one paragraph for each line', () => {
    expect(lessonSource('Slope is rise over run.\nThe run is how far it goes across.')).toBe('Slope is rise over run.\n\nThe run is how far it goes across.')
  })

  it('leaves a list, a table and a fence as they were written', () => {
    const list = '- one\n- two'
    const table = '| a | b |\n| --- | --- |\n| 1 | 2 |'
    const fence = 'See this:\n```java\nint n = 1;\n```'
    expect(lessonSource(list)).toBe(list)
    expect(lessonSource(table)).toBe(table)
    expect(lessonSource(fence)).toBe('See this:\n\n```java\nint n = 1;\n```')
  })

  it('goes on past an empty line in a program, and leaves the program as it is', () => {
    const program = 'Try it:\n\n```python\ndef f(n):\n    return n * 2\n\nprint(f(4)) # $1$\n```'
    expect(holdMarks(`${program}\n\nIt prints $8$.`)).toEqual({ text: `${program}\n\nIt prints \uE0000\uE001.`, marks: ['$8$'] })
    render(<LessonWords text={`${program}\n\nIt prints $8$.`} />)
    expect(screen.getByText('It prints', { exact: false })).toBeTruthy()
  })

  it('holds maths and a named term so markdown cannot break them', () => {
    const held = holdMarks('The slope of $x_1$ is a [[variable|a name for a value]].')
    expect(held.marks).toEqual(['$x_1$', '[[variable|a name for a value]]'])
    expect(held.text).not.toContain('$x_1$')
  })

  it('draws the Fabric page as words and a Java program, with no fence marks left', () => {
    render(<LessonWords text={FABRIC} />)
    expect(screen.getByText(/What Is a Fabric Mod/)).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Program code' })).toBeTruthy()
    expect(screen.getAllByText(/Loaded ruby_mod/).length).toBeGreaterThan(0)
    expect(document.body.textContent).not.toContain('```')
    expect(document.querySelectorAll('.sx-lesson-words > p').length).toBeGreaterThan(3)
  })

  it('draws a table', () => {
    render(<LessonWords text={'| a | b |\n| --- | --- |\n| 1 | 2 |'} />)
    expect(screen.getByRole('table')).toBeTruthy()
    expect(screen.getByText('1')).toBeTruthy()
  })

  it('still draws maths and a named term', () => {
    render(<LessonWords text={'The slope of $x_1$ is a [[variable|a name for a value]].'} />)
    expect(document.querySelector('.sx-maths')).toBeTruthy()
    expect(screen.getByTitle('a name for a value')).toBeTruthy()
  })
})

it('draws the full stop or comma after maths with the maths, and loses no word', () => {
  const { container } = render(<LessonWords text="From $x + y = 5$ you get $x = 5 - y$. Add $3y$, then stop." />)
  const held = [...container.querySelectorAll<HTMLElement>('span')].filter(one => one.style.whiteSpace === 'nowrap')
  expect(held.map(one => one.lastChild!.textContent)).toEqual(['.', ','])
  expect(container.textContent).toMatch(/you get .*\. Add .*, then stop\.$/)
})
