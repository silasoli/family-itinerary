import {
  ExperienceLink,
  ExperienceNotes,
  ExperiencePlace,
  ExperienceTitle,
  ExperienceVisited,
} from './experience-fields';

export class CreateExperienceDto {
  @ExperienceTitle()
  title: string;

  @ExperiencePlace()
  place?: string | null;

  @ExperienceLink()
  link?: string | null;

  @ExperienceNotes()
  notes?: string | null;

  @ExperienceVisited()
  visited?: boolean;
}
