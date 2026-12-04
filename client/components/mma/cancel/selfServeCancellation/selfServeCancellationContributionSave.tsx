import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { getBenefitsThreshold } from '@/client/utilities/pricingConfig/supporterPlusPricing';
import { contribToSupporterPlusFetch } from '@/client/utilities/productUtils';
import type { MonthsOrYears } from '@/shared/dates';
import { featureSwitches } from '@/shared/featureSwitches';
import { appendCorrectPluralisation } from '@/shared/generalTypes';
import {
	getMainPlan,
	isPaidSubscriptionPlan,
	MDA_TEST_USER_HEADER,
} from '@/shared/productResponse';
import type { SwitchPreviewResponse } from '@/shared/productSwitchTypes';
import { Spinner } from '../../../shared/Spinner';
import { useCancellationContext } from '../CancellationContainer';
import { cancellationEffectiveToday } from '../cancellationContexts';
import type { OptionalCancellationReasonId } from '../cancellationReason';
import {
	allowCountrySwitchDiscount,
	reasonIsEligibleForSwitch,
} from '../cancellationSaves/saveEligibilityCheck';
import { getProgressCopy } from './selfServeCancellationCopy';

// Placeholder

type SaveDestination =
	| { kind: 'confirm' }
	| {
			kind: 'pause';
			preview: DiscountPreviewResponse;
			caseId: string;
			selectedReasonId: OptionalCancellationReasonId;
	  }
	| {
			kind: 'switch';
			preview: SwitchPreviewResponse;
			caseId: string;
			selectedReasonId: OptionalCancellationReasonId;
	  }
	| {
			kind: 'contact';
			caseId: string;
			selectedReasonId: OptionalCancellationReasonId;
	  };

const journeyState = (
	caseId: string,
	selectedReasonId: OptionalCancellationReasonId,
) => ({
	selectedReasonId,
	cancellationPolicy: cancellationEffectiveToday,
	caseId,
	eligibleForFreePeriodOffer: false,
});

const sanitizeOfferData = (
	offerData: DiscountPreviewResponse,
): DiscountPreviewResponse => {
	if (!offerData.upToPeriodsType) {
		return offerData;
	}
	return {
		...offerData,
		upToPeriodsType: appendCorrectPluralisation(
			offerData.upToPeriodsType,
			offerData.upToPeriods,
		) as MonthsOrYears,
	};
};

export const SelfServeCancellationContributionSave = () => {
	const { productDetail, productType } = useCancellationContext();
	const selectedReasonId = useSelfServeCancellationStore(
		(state) => state.selectedReasonId,
	);
	const caseId = useSelfServeCancellationStore((state) => state.caseId);
	const [destination, setDestination] = useState<SaveDestination | null>(
		null,
	);

	const mainPlan = getMainPlan(productDetail.subscription);
	const isAnnualBilling =
		isPaidSubscriptionPlan(mainPlan) && mainPlan.billingPeriod === 'year';
	const isMonthlyBilling =
		isPaidSubscriptionPlan(mainPlan) && mainPlan.billingPeriod === 'month';
	const subscriptionId = productDetail.subscription.subscriptionId;
	const isTestUser = productDetail.isTestUser;
	const billingCountry = productDetail.billingCountry;
	const skipSaveOffer = !!productType.cancellation.reasons?.find(
		(reason) => reason.reasonId === selectedReasonId,
	)?.skipSaveOffer;

	useEffect(() => {
		if (!caseId || !selectedReasonId) {
			return;
		}

		let cancelled = false;
		const finish = (next: SaveDestination) => {
			if (!cancelled) {
				setDestination(next);
			}
		};
		const goToConfirm = () => finish({ kind: 'confirm' });

		const switchIsActive =
			!skipSaveOffer &&
			isAnnualBilling &&
			isPaidSubscriptionPlan(mainPlan) &&
			allowCountrySwitchDiscount(billingCountry) &&
			reasonIsEligibleForSwitch(selectedReasonId);

		const pauseIsActive =
			!skipSaveOffer &&
			!switchIsActive &&
			featureSwitches.contributionCancellationPause &&
			isMonthlyBilling;

		if (switchIsActive && isPaidSubscriptionPlan(mainPlan)) {
			const supporterPlusThreshold = getBenefitsThreshold(
				mainPlan.currencyISO,
				mainPlan.billingPeriod as 'month' | 'year',
			);
			const eligibleForContact =
				billingCountry === 'United Kingdom' &&
				mainPlan.price / 100 <= supporterPlusThreshold * 0.5 &&
				reasonIsEligibleForSwitch(selectedReasonId);

			void contribToSupporterPlusFetch(
				subscriptionId,
				true,
				isTestUser,
				true,
			)
				.then(async (response) => {
					if (!response.ok) {
						finish(
							eligibleForContact
								? {
										kind: 'contact',
										caseId,
										selectedReasonId,
								  }
								: { kind: 'confirm' },
						);
						return;
					}
					const preview =
						(await response.json()) as SwitchPreviewResponse;
					finish({
						kind: 'switch',
						preview,
						caseId,
						selectedReasonId,
					});
				})
				.catch(() => {
					finish(
						eligibleForContact
							? { kind: 'contact', caseId, selectedReasonId }
							: { kind: 'confirm' },
					);
				});
		} else if (pauseIsActive) {
			void fetchWithDefaultParameters('/api/discounts/preview-discount', {
				method: 'POST',
				body: JSON.stringify({ subscriptionNumber: subscriptionId }),
				headers: {
					'Content-Type': 'application/json',
					[MDA_TEST_USER_HEADER]: `${isTestUser}`,
				},
			})
				.then(async (response) => {
					if (!response.ok) {
						goToConfirm();
						return;
					}
					const preview = sanitizeOfferData(
						(await response.json()) as DiscountPreviewResponse,
					);
					finish({
						kind: 'pause',
						preview,
						caseId,
						selectedReasonId,
					});
				})
				.catch(goToConfirm);
		} else {
			goToConfirm();
		}

		return () => {
			cancelled = true;
		};
	}, [
		billingCountry,
		caseId,
		isAnnualBilling,
		isMonthlyBilling,
		isTestUser,
		mainPlan,
		selectedReasonId,
		skipSaveOffer,
		subscriptionId,
	]);

	if (!destination) {
		return (
			<Spinner
				loadingMessage={getProgressCopy(productDetail).checkingDetails}
			/>
		);
	}

	if (destination.kind === 'pause') {
		return (
			<Navigate
				to="../pause"
				replace
				state={{
					...destination.preview,
					...journeyState(
						destination.caseId,
						destination.selectedReasonId,
					),
				}}
			/>
		);
	}

	if (destination.kind === 'switch') {
		return (
			<Navigate
				to="../switch"
				replace
				state={{
					...destination.preview,
					...journeyState(
						destination.caseId,
						destination.selectedReasonId,
					),
				}}
			/>
		);
	}

	if (destination.kind === 'contact') {
		return (
			<Navigate
				to="../contact-us"
				replace
				state={journeyState(
					destination.caseId,
					destination.selectedReasonId,
				)}
			/>
		);
	}

	return <Navigate to="../confirm" replace />;
};
