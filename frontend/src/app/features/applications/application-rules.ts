import { ApplicationStatus } from '../../shared/models';

/**
 * Which drag-and-drop moves are allowed on the applications board.
 *
 * The board calls this when a card is dropped into another column. Returning false
 * cancels the move and the card snaps back to its original column.
 *
 * Statuses, in pipeline order:
 *   SAVED → APPLIED → SCREENING → INTERVIEW → TECHNICAL_TEST → OFFER
 * plus two outcomes that can happen at almost any time: REJECTED, WITHDRAWN.
 *
 * Things to decide:
 * - Can a card go backwards (e.g. INTERVIEW → APPLIED)? Real hiring processes do loop back,
 *   but a backwards drag is also the most common accidental drop.
 * - Can a card skip stages (SAVED → INTERVIEW)? Some companies call you before you "apply".
 * - Are REJECTED / WITHDRAWN final, or can they be re-opened (e.g. the company calls back)?
 * - Should SAVED → REJECTED be allowed (you were never in the process)?
 */
export function canMoveTo(from: ApplicationStatus, to: ApplicationStatus): boolean {
  // TODO(you): implement the transition rule (5–10 lines). See the questions above.
  // Until then every move is allowed, so the board works either way.
  return from !== to;
}
