export const campusSymbols = [
  { name: 'หอสมุด', path: 'M3 9 16 3 29 9ZM6 13v11m7-11v11m6-11v11m7-11v11M3 28h26' },
  { name: 'น้ำพุ', path: 'M4 18q12 17 24 0ZM16 17V9c0-9-11-7-11 1m11 0c0-10 11-10 11 0M10 28h12' },
  { name: 'หนังสือ', path: 'M3 6q7-2 13 3 6-5 13-3v18q-8-2-13 3-5-5-13-3ZM16 9v18' },
  { name: 'แก้วชา', path: 'M6 9h20l-3 19H9ZM4 9h24M16 9l3-6h6M9 16q5-3 8 0t7 0M13 22h1m5-1h1' },
  { name: 'ดินสอ', path: 'm4 28 2-9L22 3l7 7-16 16ZM6 19l7 7m5-19 7 7' },
  { name: 'หมวกบัณฑิต', path: 'M2 12 16 5l14 7-14 7ZM7 15v8q9 6 18 0v-8m4-2v9' },
  { name: 'หอนาฬิกา', path: 'M6 28h20M9 28V10h14v18M5 10 16 3l11 7ZM16 14v5l3 2' },
  { name: 'กระเป๋า', path: 'M11 8a5 5 0 0 1 10 0m-6 0h2q10 0 10 10v10H5V18Q5 8 15 8ZM10 28v-9h12v9m-10-5h3' },
];

export function CampusIcon({ value }: { value: number }) {
  return (
    <svg aria-hidden="true" className="size-3/5" viewBox="0 0 32 32" fill="none"
      stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
      <path d={campusSymbols[value - 1]?.path} />
    </svg>
  );
}
