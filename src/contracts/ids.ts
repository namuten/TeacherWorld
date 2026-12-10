import { z } from 'zod';

/** ID conventions — docs/content-schema.md §2. */
export const KEBAB_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const LAB_ID_RE = /^[a-z][a-z0-9]*$/;
export const LESSON_ID_RE = /^[a-z][a-z0-9]*\/[a-z0-9]+(?:-[a-z0-9]+)*-\d{2}$/;
export const MISCONCEPTION_ID_RE = /^mc-[a-z0-9-]+$/;
export const SEMVER_RE = /^\d+\.\d+\.\d+$/;

export const KebabId = z.string().regex(KEBAB_RE, 'must be kebab-case');
export const LabId = z.string().regex(LAB_ID_RE, 'lab id must be a lowercase word');
export const LessonId = z.string().regex(LESSON_ID_RE, 'lesson id must be <lab>/<slug>-NN');
export const MisconceptionId = z.string().regex(MISCONCEPTION_ID_RE, 'must start with mc-');
export const SemVer = z.string().regex(SEMVER_RE, 'must be semver x.y.z');

export const PartId = KebabId;
export const PortId = KebabId;
export const InstanceId = KebabId;
export type PartId = z.infer<typeof PartId>;
export type PortId = z.infer<typeof PortId>;
export type InstanceId = z.infer<typeof InstanceId>;
export type ConnectionId = string;
