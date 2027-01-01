import { counted, oneOf, onOff, type Inside, type Simulation } from '../../../core/simulation/define.js'

/** Its corners from the top left, clockwise. The sheet goes from -1 to 1. */
const SHAPES: Record<string, [number, number][]> = {
  square: [[-0.25, 0.25], [0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]],
  rectangle: [[-0.5, 0.25], [0.5, 0.25], [0.5, -0.25], [-0.5, -0.25]],
  parallelogram: [[-0.5, 0.25], [0.25, 0.25], [0.5, -0.25], [-0.25, -0.25]],
  rhombus: [[0, 0.5], [0.25, 0], [0, -0.5], [-0.25, 0]],
  kite: [[0, 0.25], [0.25, 0], [0, -0.75], [-0.25, 0]],
  trapezoid: [[-0.25, 0.25], [0.25, 0.25], [0.5, -0.25], [-0.5, -0.25]],
}
/** PhET's own names, the closest one first: a square is never called a rectangle. */
const NAMES = { square: 'SQUARE', rectangle: 'RECTANGLE', rhombus: 'RHOMBUS', parallelogram: 'PARALLELOGRAM', kite: 'KITE', 'isosceles trapezoid': 'ISOSCELES_TRAPEZOID', trapezoid: 'TRAPEZOID', dart: 'DART', triangle: 'TRIANGLE', 'convex quadrilateral': 'CONVEX_QUADRILATERAL', 'concave quadrilateral': 'CONCAVE_QUADRILATERAL' }
const shapeIn = ({ model }: Inside) => model.quadrilateralShapeModel
/** A corner this close to 90 degrees is drawn as one. */
const SQUARE_ENOUGH = 0.02
const shown = (key: string, says: string) => onOff(says, ({ model }, on) => { model.visibilityModel[`${key}VisibleProperty`].value = on })

export const quadrilateral: Simulation = {
  title: 'Quadrilateral',
  file: { version: '1.1.12', sha256: 'a301776e3fd5b8676db217486b4c8852b030f32cc05590dc65dac142bad7a522' },
  about: ['quadrilateral', 'parallelogram', 'rhombus', 'trapezoid', 'trapezium', 'kite'],
  shows: 'a four-sided shape and its name as its corners are moved',
  screens: {
    shape: {
      n: 1, title: 'Quadrilateral',
      opens: 'a square ABCD with its name hidden. Drag a corner or a side, and press Shape Name to see what it is',
      set: {
        shape: oneOf(Object.fromEntries(Object.keys(SHAPES).map(name => [name, name])), 'the shape', ({ model }, name) => {
          const shape = model.quadrilateralShapeModel
          const corners = [shape.vertexA, shape.vertexB, shape.vertexC, shape.vertexD]
          const { constructor: Point } = corners[0].positionProperty.value
          shape.setPropertiesDeferred(true)
          corners.forEach((corner, i) => { corner.positionProperty.value = new Point(...SHAPES[name]![i]!) })
          shape.setPropertiesDeferred(false)
        }),
        'show-name': shown('shapeName', 'its name is written over it'),
        grid: shown('grid', 'a grid is behind it'),
        diagonals: shown('diagonalGuides', 'its diagonals are drawn'),
      },
      tells: {
        shape: oneOf(NAMES, 'the shape', undefined, inside => shapeIn(inside).shapeNameProperty.value.name),
        'parallel-pairs': counted(0, 2, 'the number of pairs of parallel sides', inside => shapeIn(inside).parallelSidePairsProperty.value.length),
        'right-angles': counted(0, 4, 'the number of right angles', inside => shapeIn(inside).vertices.filter(({ angleProperty }: Inside['model']) => Math.abs(angleProperty.value - Math.PI / 2) < SQUARE_ENOUGH).length),
      },
    },
  },
}
