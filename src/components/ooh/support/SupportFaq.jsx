import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const FAQS = [
  {
    q: 'Is OOH Earth really open-source?',
    a: 'Yes — AGPL-3.0 for code, CC BY-SA 4.0 for content. The code and content licences are published in the repository.',
  },
  {
    q: 'Do I need an account to use the map?',
    a: 'No. The Field Atlas is public and you can report without an account. Register a member handle to claim leads and build a profile.',
  },
  {
    q: 'Where does my donation go?',
    a: 'Donations are paused while we confirm our fiscal hosting arrangements. Write to hello@ooh.earth with questions about earlier contributions.',
  },
  {
    q: 'How do I report advertising I see?',
    a: 'Open /report, drop a pin, add a photo and the access key if you know it. It is saved as pending and listed publicly only if a moderator verifies it. Anyone who has a photo’s link can open the photo.',
  },
  {
    q: 'What is adbusting?',
    a: 'Subverting, reclaiming, or replacing corporate advertising in public space — documented, non-destructive, and part of the wider subvertising movement.',
  },
  {
    q: 'Can my organisation partner with OOH Earth?',
    a: 'Yes. Use the contact form here or reach the agency directly — we work with NGOs, Adfree Cities networks, and civic-tech funders.',
  },
];

export default function SupportFaq() {
  return (
    <Accordion type="single" collapsible className="border border-slate2">
      {FAQS.map((f, i) => (
        <AccordionItem
          key={i}
          value={`q-${i}`}
          className="border-b border-slate2/50 last:border-0 px-1"
        >
          <AccordionTrigger className="px-3 py-4 text-left font-display text-sm font-semibold text-silver hover:no-underline hover:text-ozone data-[state=open]:text-ozone">
            {f.q}
          </AccordionTrigger>
          <AccordionContent className="px-3 pb-4 font-mono text-[11px] leading-relaxed text-darkgray">
            {f.a}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
