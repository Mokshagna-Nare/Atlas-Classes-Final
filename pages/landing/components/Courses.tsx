
import React from 'react';
import { COURSES_DATA } from '../../../constants';
import { Course } from '../../../types';
import { ArrowRightIcon, AxisIllustration, CompassIllustration, NexusIllustration } from '../../../components/icons';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { useFeatures } from '../features';
import { buttonSecondary, cardHover, cardStatic, lightCardWash } from '../ui';

const courseIcons: { [key: string]: React.FC<{ className?: string }> } = {
    COMPASS: CompassIllustration,
    AXIS: AxisIllustration,
    NEXUS: NexusIllustration,
};

const CourseCard: React.FC<{ course: Course; onEnquire: (title: string) => void }> = ({ course, onEnquire }) => {
    const Icon = courseIcons[course.code ?? ''];
    return (
    <article className={`group/card ${cardHover} ${lightCardWash} h-full p-8 sm:p-10 flex flex-col items-center text-center overflow-hidden`}>
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-atlas-primary/10 blur-3xl transition-all duration-700 ease-premium group-hover/card:bg-atlas-primary/20 group-hover/card:scale-125 light:inset-x-0 light:top-0 light:left-0 light:bg-transparent light:group-hover/card:bg-transparent light:h-52 light:w-auto light:translate-x-0 light:rounded-none light:blur-0 light:bg-[linear-gradient(180deg,rgba(232,247,240,1),rgba(232,247,240,0))] light:group-hover/card:scale-100 light:group-hover/card:bg-[linear-gradient(180deg,rgba(214,242,229,1),rgba(214,242,229,0))] light:hidden" aria-hidden="true" />
        <div className={`relative p-6 bg-atlas-dark rounded-full mb-8 border border-white/10 shadow-inner transition-[border-color,box-shadow] duration-500 ease-premium group-hover/card:border-emerald-400/40 group-hover/card:shadow-[0_0_0_6px_rgba(16,185,129,0.06),0_0_40px_-6px_rgba(16,185,129,0.55)] light:border-brand-line light:bg-paper light:shadow-[0_1px_2px_rgba(16,24,40,0.05),0_12px_28px_-14px_rgba(15,122,85,0.30)] light:group-hover/card:border-[#a9dcc3] light:group-hover/card:shadow-[0_0_0_8px_rgba(15,122,85,0.06),0_16px_32px_-14px_rgba(15,122,85,0.36)]`}>
            <span className="block transition-transform duration-700 ease-premium group-hover/card:-translate-y-1 group-hover/card:scale-110 group-hover/card:-rotate-6">
                {Icon && <Icon className="h-24 w-24 text-atlas-primary light:text-brand-deep mb-6" />}
            </span>
        </div>
        <h3 className={`relative text-xl sm:text-2xl font-bold text-white mb-4 transition-colors duration-500 group-hover/card:text-emerald-300 light:group-hover/card:text-brand-deep`}>{course.title}</h3>
        {course.code && <p className="relative -mt-2 mb-4 text-sm font-semibold tracking-wide text-emerald-300 light:text-brand-deep">{course.code}</p>}
        <p className="relative text-gray-400 mb-8 flex-grow leading-relaxed text-base sm:text-lg">{course.description}</p>
        <button
            type="button"
            onClick={() => onEnquire(course.title)}
            className={`group/btn ${buttonSecondary} relative mt-auto w-full rounded-xl px-5 py-3 text-sm whitespace-nowrap group-hover/card:border-emerald-400/30 light:hover:!border-brand-line light:hover:!bg-brand-pale light:hover:!text-brand-deep`}
        >
            Ask about {course.code ?? course.title}
            <ArrowRightIcon className="h-4 w-4 transition-transform duration-300 ease-premium group-hover/btn:translate-x-1" />
        </button>
    </article>
    );
};

const Courses: React.FC<{ onEnquire: (programTitle: string) => void }> = ({ onEnquire }) => {
  const { seniorClasses } = useFeatures();
  return (
    <section className={`${SECTION_SPACING} bg-canvas relative light:bg-canvas-cool`}>
      <div className="container mx-auto px-6">
        <SectionHeading
          eyebrow="Programmes"
          title={seniorClasses ? 'Programmes for Grades 6–12' : 'Programmes for Grades 6–10'}
          subtitle="Pick the one that matches where your students are heading."
        />
        <div data-spotlight-group className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {COURSES_DATA.map((course, i) => (
            <Reveal key={course.id} delay={i * 100} className={`h-full ${i === 2 ? 'md:col-span-2 lg:col-span-1 md:max-w-xl md:mx-auto md:w-full lg:max-w-none' : ''}`}>
              <CourseCard course={course} onEnquire={onEnquire} />
            </Reveal>
          ))}
        </div>
        {seniorClasses && (
          <Reveal className="mt-6 lg:mt-8">
            <article className={`${cardStatic} flex flex-col gap-6 p-7 sm:p-9 md:flex-row md:items-center md:justify-between`}>
              <div>
                <h3 className="text-2xl font-bold text-white">JEE and NEET for Classes 11–12 and PU colleges</h3>
                <p className="mt-2 max-w-2xl leading-relaxed text-gray-400">Chapter tests, part tests and full mock exams for students writing JEE Main, NEET or KCET.</p>
              </div>
              <button type="button" onClick={() => onEnquire('Classes 11–12 JEE and NEET')} className={`${buttonSecondary} shrink-0 rounded-xl px-6 py-3 text-sm`}>Ask about Classes 11–12</button>
            </article>
          </Reveal>
        )}
      </div>
    </section>
  );
};

export default Courses;
