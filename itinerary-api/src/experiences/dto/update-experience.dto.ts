import {
  ExperienceLink,
  ExperienceNotes,
  ExperiencePlace,
  ExperienceTitle,
  ExperienceVisited,
} from './experience-fields';

// An absent detail keeps its value. The title or the mark sent as null, "" or
// whitespace is refused as missing; an optional detail is cleared.
export class UpdateExperienceDto {
  @ExperienceTitle({ optional: true })
  title?: string;

  @ExperiencePlace()
  place?: string | null;

  @ExperienceLink()
  link?: string | null;

  @ExperienceNotes()
  notes?: string | null;

  @ExperienceVisited()
  visited?: boolean;
}
