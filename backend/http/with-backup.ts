import 'server-only'

/** Time left to the first source before the second one starts as well. */
const PATIENCE_MS = 2_500

/**
 * Two sources for one answer. The second one starts when the first fails or is late, and then the first answer wins:
 * neither a limit nor an outage of a single source can leave the map empty.
 */
export async function withBackup<T>(first: () => Promise<T>, backup: () => Promise<T>): Promise<T> {
  const answer = first()
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(resolve, PATIENCE_MS, null)
  })
  try {
    const inTime = await Promise.race([answer.then((value) => ({ value })), late])
    if (inTime) return inTime.value
  } catch (error) {
    // The reason of the first failure is the one that helps.
    return backup().catch((other) => {
      console.warn('Les deux sources ont échoué', other)
      throw error
    })
  } finally {
    clearTimeout(timer)
  }
  return Promise.any([answer, backup()]).catch((error: AggregateError) => {
    throw error.errors[0]
  })
}
