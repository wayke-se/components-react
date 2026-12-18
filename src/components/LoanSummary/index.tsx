import React from 'react';

import { Caption, Item, Label, Value, Wrapper } from './wrapper';

interface LoanSummaryItem {
  label: string;
  value: string;
  caption?: string;
}

interface LoanSummaryProps {
  items: LoanSummaryItem[];
}

/**
 * Figures shown side by side at the same size: the consumer credit law wants
 * the effective rate as prominent as the monthly cost.
 */
const LoanSummary = ({ items }: LoanSummaryProps) => (
  <Wrapper>
    {items.map((item) => (
      <Item key={item.label}>
        <Label>{item.label}</Label>
        <Value>{item.value}</Value>
        {item.caption && <Caption>{item.caption}</Caption>}
      </Item>
    ))}
  </Wrapper>
);

export default LoanSummary;
