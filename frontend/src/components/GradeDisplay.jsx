import { GRADE_CLASSES } from '../utils/grading';

/**
 * GradeDisplay — shows a grade letter with the appropriate glow color.
 * Props:
 *   grade (string) — 'S+', 'S', 'A', 'B', 'C', 'D', 'E', 'F'
 *   size (string) — CSS font-size, default '6rem'
 */
export default function GradeDisplay({ grade, size = '6rem' }) {
    const cls = GRADE_CLASSES[grade] || 'grade-f';
    return (
        <p className={cls} style={{ fontSize: size, fontWeight: 800, transition: 'all 0.3s' }}>
            {grade}
        </p>
    );
}
