import styled from 'styled-components';

import { size } from '../../layout/helpers';

export const Wrapper = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(${size(16)}, 1fr));
  gap: ${size(2)};
  padding: ${size(2)};
  border: 1px solid ${(props) => props.theme.color.border};
  border-radius: 3px;
`;

export const Item = styled.div`
  line-height: 1.3;
`;

export const Label = styled.div`
  font-size: 0.875rem;
`;

export const Value = styled.div.attrs(() => ({
  className: 'wayke__theme wayke__font--bold',
}))`
  margin-top: ${size(0.5)};
  font-size: 1.5rem;
`;

export const Caption = styled.div`
  margin-top: ${size(0.5)};
  font-size: 0.875rem;
  color: ${(props) => props.theme.color.textDarkLighten};
`;
