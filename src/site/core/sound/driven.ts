/** A script drives this browser, and nobody listens. Syntax is silent then: macOS keeps the speaker open for every test
 *  browser that made a sound, and its sound service grew to 12 GB of them. What is said still takes its time. */
export const isDriven = () => typeof navigator !== 'undefined' && navigator.webdriver === true
