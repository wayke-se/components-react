import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PaymentResponse } from '../../Gql/ad/types';
import useLoanCalculation from '../../Gql/ad/useLoanCalculation';
import { adEvent, num, range } from '../../Gql/ad/view';
import useAdContext from '../../State/Ad/AdContext';
import useSettings from '../../State/Settings/useSettings';
import { formatRate, numberSeparator } from '../../utils/formats';
import PubSub from '../../utils/pubsub/pubsub';
import Content from '../Content';
import { ContentLogo, ContentLogoMedia, ContentLogoText } from '../ContentLogo';
import { CreditorDisclaimer } from '../CreditorDisclaimer';
import DataList from '../DataList';
import { H3 } from '../Heading';
import LoanSummary from '../LoanSummary';
import LogoBox from '../LogoBox';
import Modal from '../Modal';
import SliderWithLabel from '../RangeSlider/SliderWithLabel';
import RangeSliderLabel from '../RangeSliderLabel';
import { Repeat, RepeatSmall, RepeatTiny } from '../Repeat';

const stepGenerator = (
  step: number,
  max: number,
  steps: number[] = [],
  current?: number
): number[] => {
  if (step === 0 && current === undefined) return steps;

  if (current !== undefined && current >= max && step !== 0) {
    return steps;
  }

  const nextCurrent = current ? step + current : step;
  steps.push(nextCurrent);
  return stepGenerator(step, max, steps, nextCurrent);
};

interface LoanModalProps {
  loan: PaymentResponse;
  onClose: () => void;
}

/** A term the dealer has locked: its value, never a slider (2026:1011 wants it shown). */
const LockedTerm = ({ label, value, note }: { label: string; value: string; note: string }) => (
  <>
    <RepeatTiny>
      <RangeSliderLabel label={label} value={value} />
    </RepeatTiny>
    <RepeatTiny>
      <Content small>
        <p>{note}</p>
      </Content>
    </RepeatTiny>
  </>
);

const LoanModal = ({ loan: option, onClose }: LoanModalProps) => {
  const { t } = useTranslation();
  const ad = useAdContext();
  const { publicApi, marketCode } = useSettings();
  const trackPayload = useMemo(() => adEvent(ad), [ad]);

  const [variables, setVariables] = useState({
    duration: num(option.duration?.current),
    downPayment: num(option.downPayment?.current),
    residual: num(option.residual?.current),
  });

  const { loading, payment } = useLoanCalculation(publicApi, ad.id, {
    financialOptionId: option.financialOptionId,
    ...variables,
  });

  // The API snaps the values to its steps; the sliders follow what it settled on.
  useEffect(() => {
    if (payment) {
      setVariables({
        duration: num(payment.duration?.current) || 0,
        downPayment: num(payment.downPayment?.current) || 0,
        residual: num(payment.residual?.current) || 0,
      });
    }
  }, [payment]);

  const { residual } = variables;
  const downPayment = range(payment?.downPayment);
  const downPaymentCurrent = downPayment?.current || 0;
  const downPaymentMin = downPayment?.min || 0;
  const downPaymentMax = downPayment?.max || 0;
  const downPaymentSteps = stepGenerator(downPayment?.step || 0, downPaymentMax);
  const onDownPaymentChange = useCallback(
    (values: readonly number[]) => {
      PubSub.publish('FinanceInterest', trackPayload);
      setVariables({ ...variables, downPayment: values[0] });
    },
    [variables, trackPayload]
  );

  const duration = range(payment?.duration);
  const durationCurrent = duration?.current || 0;
  const durationMin = duration?.min || 0;
  const durationMax = duration?.max || 0;
  const durationSteps = stepGenerator(duration?.step || 0, durationMax);
  const onDurationChange = useCallback(
    (values: readonly number[]) => {
      PubSub.publish('FinanceInterest', trackPayload);
      setVariables({ ...variables, duration: values[0] });
    },
    [variables, trackPayload]
  );

  const residualRange = range(payment?.residual);
  const residualCurrent = (residualRange?.current || 0) * 100;
  const residualMin = (residualRange?.min || 0) * 100;
  const residualMax = (residualRange?.max || 0) * 100;
  // 0.55 * 100 is 55.00000000000001: round what is shown as text.
  const residualPercent = Math.round(residualCurrent * 100) / 100;
  const residualSteps = stepGenerator((residualRange?.step || 0) * 100, residualMax);
  const onResidualChange = useCallback(
    (values: readonly number[]) => {
      PubSub.publish('FinanceInterest', trackPayload);
      setVariables({ ...variables, residual: values[0] / 100 });
    },
    [variables, trackPayload]
  );

  const money = (value: number) => `${numberSeparator(value)} ${t('currency.default')}`;
  const months = (value: number) => `${value} ${t('item.financialOptions.months')}`;
  // From the list: calculatePayment always answers fixed: false.
  const locked = {
    downPayment: !!option.downPayment?.fixed,
    duration: !!option.duration?.fixed,
    residual: !!option.residual?.fixed,
  };
  const lockedNote = t('item.financialOptions.lockedByDealer');

  const interestText = formatRate(num(payment?.interest), marketCode);
  const effectiveInterestText = formatRate(num(payment?.effectiveInterest), marketCode);
  const monthlyCost = num(payment?.monthlyCost);
  const interestType = payment?.interestType || option.interestType;
  const interestTypeText = interestType
    ? ` ${t(`item.financialOptions.interestType.${interestType}`)}`
    : '';
  const administrationFee = num(payment?.administrationFee) ?? num(option.administrationFee) ?? 0;
  const setupFee = num(payment?.setupFee) ?? num(option.setupFee) ?? 0;
  const institution = payment?.financialInstitution || option.financialInstitution;
  const intermediaryRole = payment?.intermediaryRole || option.intermediaryRole;
  const sellerName = ad.branch?.displayName || undefined;
  const cashPrice = num(payment?.vehiclePrice) ?? num(ad.pricing?.cash?.price.amount);
  const loanAmount = num(payment?.loanAmount);
  const finalPayment = num(payment?.finalPayment) ?? num(payment?.totalResidualValue);
  const registrationFee = num(payment?.registrationFee);
  const totalAmountToPay = num(payment?.totalAmountToPay);
  const totalVehicleCost = num(payment?.totalVehicleCost);
  const image = option.imageUrl || undefined;
  const name = option.name || option.financialInstitution;

  // The representative example: every row the law asks for that has a value.
  const example: { label: string; value: string }[] = [
    ...(cashPrice
      ? [{ label: t('item.financialOptions.cashPrice'), value: money(cashPrice) }]
      : []),
    { label: t('item.financialOptions.downPayment'), value: money(downPaymentCurrent) },
    ...(loanAmount
      ? [{ label: t('item.financialOptions.loanAmount'), value: money(loanAmount) }]
      : []),
    { label: t('item.financialOptions.interest'), value: `${interestText}${interestTypeText}` },
    { label: t('item.financialOptions.effectiveinterest'), value: effectiveInterestText },
    { label: t('item.financialOptions.fixedTerm'), value: months(durationCurrent) },
    ...(monthlyCost
      ? [
          {
            label: t('item.financialOptions.instalments'),
            value: `${payment?.numberOfInstallments ?? durationCurrent} × ${money(monthlyCost)}`,
          },
        ]
      : []),
    ...(finalPayment
      ? [
          {
            label: t('item.financialOptions.finalPayment', { percent: residualPercent }),
            value: money(finalPayment),
          },
        ]
      : []),
    { label: t('item.financialOptions.setupFee'), value: money(setupFee) },
    ...(registrationFee
      ? [{ label: t('item.financialOptions.registrationFee'), value: money(registrationFee) }]
      : []),
    {
      label: t('item.financialOptions.administrationFee'),
      value: `${numberSeparator(administrationFee)} ${t('currency.monthly')}`,
    },
    {
      label: t('item.financialOptions.totalCreditCost'),
      value: money(num(payment?.totalCreditCost) || 0),
    },
    ...(totalAmountToPay
      ? [{ label: t('item.financialOptions.totalAmountToPay'), value: money(totalAmountToPay) }]
      : []),
    ...(totalVehicleCost
      ? [{ label: t('item.financialOptions.totalCost'), value: money(totalVehicleCost) }]
      : []),
    ...(institution ? [{ label: t('item.financialOptions.creditor'), value: institution }] : []),
    ...(intermediaryRole && sellerName
      ? [
          {
            label: t('item.financialOptions.creditIntermediary'),
            value: t(`item.financialOptions.intermediary.${intermediaryRole}`, {
              seller: sellerName,
              institution: institution || '',
            }),
          },
        ]
      : []),
  ];

  return (
    <Modal title={t('item.financialOptions.loanOptions')} onClose={onClose}>
      {option.description ? (
        <Repeat>
          <ContentLogo>
            <ContentLogoText>
              <Content>
                <p>{option.description}</p>
              </Content>
            </ContentLogoText>
            {image && (
              <ContentLogoMedia>
                <LogoBox logo={image} alt={name || t('common.logotype')} wide />
              </ContentLogoMedia>
            )}
          </ContentLogo>
        </Repeat>
      ) : (
        <>
          {image && (
            <Repeat>
              <LogoBox logo={image} alt={name || t('common.logotype')} wide />
            </Repeat>
          )}
        </>
      )}
      <Repeat>
        <RepeatSmall>
          {locked.downPayment ? (
            <LockedTerm
              label={t('item.financialOptions.downPayment')}
              value={money(downPaymentCurrent)}
              note={lockedNote}
            />
          ) : (
            <SliderWithLabel
              label={t('item.financialOptions.downPayment')}
              values={[downPaymentCurrent]}
              domain={[downPaymentMin, downPaymentMax]}
              steps={downPaymentSteps}
              unit={t('currency.default')}
              loading={loading}
              onChange={onDownPaymentChange}
            />
          )}
        </RepeatSmall>
        <RepeatSmall>
          {locked.duration ? (
            <LockedTerm
              label={t('item.financialOptions.duration')}
              value={months(durationCurrent)}
              note={lockedNote}
            />
          ) : (
            <SliderWithLabel
              label={t('item.financialOptions.duration')}
              values={[durationCurrent]}
              domain={[durationMin, durationMax]}
              steps={durationSteps}
              unit={t('item.financialOptions.months')}
              loading={loading}
              onChange={onDurationChange}
            />
          )}
        </RepeatSmall>
        {locked.residual
          ? // The lock wins over the range: a term locked at 0 % is never draggable.
            (residualMax !== 0 || residualCurrent > 0) && (
              <RepeatSmall>
                <LockedTerm
                  label={t('item.financialOptions.residual')}
                  value={`${residualPercent} %`}
                  note={lockedNote}
                />
              </RepeatSmall>
            )
          : residual !== undefined &&
            residualMax !== 0 && (
              <RepeatSmall>
                <SliderWithLabel
                  label={t('item.financialOptions.residual')}
                  values={[residualCurrent]}
                  domain={[residualMin, residualMax]}
                  steps={residualSteps}
                  unit="%"
                  loading={loading}
                  onChange={onResidualChange}
                />
              </RepeatSmall>
            )}
        {monthlyCost !== undefined && (
          <RepeatSmall>
            <LoanSummary
              items={[
                {
                  label: t('item.financialOptions.monthlyCost'),
                  value: `${numberSeparator(monthlyCost)} ${t('currency.monthly')}`,
                  caption:
                    administrationFee > 0
                      ? t('item.financialOptions.feeIncluded', {
                          fee: `${numberSeparator(administrationFee)} ${t('currency.monthly')}`,
                        })
                      : undefined,
                },
                {
                  label: t('item.financialOptions.effectiveinterest'),
                  value: effectiveInterestText,
                  caption: t('item.financialOptions.interestCaption', {
                    interest: `${interestText}${interestTypeText}`,
                  }),
                },
              ]}
            />
          </RepeatSmall>
        )}

        {/* Always shown: no "show more" (2026:1011). */}
        <RepeatSmall>
          <RepeatTiny>
            <H3 as="h3" noMargin>
              {t('item.financialOptions.representativeExample')}
            </H3>
          </RepeatTiny>
          <DataList items={example} />
        </RepeatSmall>
      </Repeat>
      {marketCode === 'SE' && (
        <Repeat>
          <CreditorDisclaimer />
        </Repeat>
      )}
    </Modal>
  );
};

export default LoanModal;
