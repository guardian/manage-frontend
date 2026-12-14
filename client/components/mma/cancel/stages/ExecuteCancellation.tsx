import { css } from '@emotion/react';
import { space } from '@guardian/source/foundations';
import { Button } from '@guardian/source/react-components';
import type { ReactNode } from 'react';
import { useContext } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { featureSwitches } from '@/shared/featureSwitches';
import type {
	MembersDataApiResponse,
	ProductDetail,
} from '../../../../../shared/productResponse';
import {
	isProduct,
	MDA_TEST_USER_HEADER,
} from '../../../../../shared/productResponse';
import type {
	ProductType,
	ProductTypeWithCancellationFlow,
} from '../../../../../shared/productTypes';
import { fetchWithDefaultParameters } from '../../../../utilities/fetch';
import { createProductDetailFetcher } from '../../../../utilities/productUtils';
import { GenericErrorScreen } from '../../../shared/GenericErrorScreen';
import { AsyncLoader } from '../../shared/AsyncLoader';
import { ProgressIndicator } from '../../shared/ProgressIndicator';
import { ProgressStepper } from '../../shared/ProgressStepper';
import type {
	CancellationContextInterface,
	CancellationRouterState,
} from '../CancellationContainer';
import { useCancellationContext } from '../CancellationContainer';
import {
	cancellationEffectiveToday,
	CancellationReasonContext,
} from '../cancellationContexts';
import { generateEscalationCausesList } from '../cancellationFlowEscalationCheck';
import type {
	CancellationReasonId,
	OptionalCancellationReasonId,
} from '../cancellationReason';
import { getCancellationSummary, isCancelled } from '../CancellationSummary';
import { CaseUpdateAsyncLoader, getUpdateCasePromise } from '../caseUpdate';
import { SelfServeCancellationExecute } from '../selfServeCancellation/selfServeCancellationExecute';
import {
	isGuardianAdLiteProduct,
	isSelfServeCancellationJourneyEnabled,
} from '../selfServeCancellation/selfServeCancellationFeature';

interface RouterState extends CancellationRouterState {
	eligibleForFreePeriodOffer?: boolean;
	eligibleForPause?: boolean;
}

class PerformCancelAsyncLoader extends AsyncLoader<MembersDataApiResponse> {}

const getCancelFunc =
	(
		subscriptionName: string,
		productType: ProductType,
		reason: OptionalCancellationReasonId,
		isTestUser: boolean,
		withSubscriptionResponseFetcher: () => Promise<Response>,
	) =>
	async () => {
		if (productType.productType === 'contributions') {
			// recurring contributions are cancelled via the new cancellation-api
			await fetchWithDefaultParameters(
				`/api/subscriptions/${subscriptionName}/cancel`,
				{
					method: 'POST',
					body: JSON.stringify({ reason }),
					headers: {
						'Content-Type': 'application/json',
						[MDA_TEST_USER_HEADER]: `${isTestUser}`,
					},
				},
			);
		} else {
			const isSupporterPlus =
				productType.allProductsProductTypeFilterString ===
				'SupporterPlus';
			const cancellationApi = isSupporterPlus
				? '/api/supporter-plus-cancel/'
				: '/api/cancel/';
			await fetchWithDefaultParameters(
				`${cancellationApi}${subscriptionName}`,
				{
					method: 'POST',
					body: JSON.stringify({ reason }),
					headers: { 'Content-Type': 'application/json' },
				},
			);
		}
		// the cancel response isn't used to determine the outcome, so fetch subscription to determine cancellation result...

		return await withSubscriptionResponseFetcher();
	};

const getCaseUpdateWithCancelOutcomeFunc =
	(caseId: string, productDetail: ProductDetail) => () =>
		getUpdateCasePromise(
			productDetail.isTestUser,
			isCancelled(productDetail.subscription) ? '_CANCELLED' : '_ERROR',
			caseId,
			isCancelled(productDetail.subscription)
				? {
						Subject: 'Online Cancellation Completed',
				  }
				: {
						Case_Journey__c: 'Assisted',
						Subject: 'Online Cancellation Error',
						Status: 'New',
						Priority: 'High',
				  },
		);

const getCaseUpdateFuncForEscalation =
	(caseId: string, escalationCauses: string[], isTestUser: boolean) => () =>
		getUpdateCasePromise(isTestUser, '_ESCALATED', caseId, {
			Case_Journey__c: 'Assisted',
			Subject: `Online Cancellation MANUAL INTERVENTION REQUIRED - ${escalationCauses.join(
				' & ',
			)}`,
			Status: 'New',
			Priority: 'High',
		});

const ReturnToAccountButton = () => {
	const navigate = useNavigate();
	return (
		<Button
			cssOverrides={css`
				margin-top: ${space[5]}px;
			`}
			priority="tertiary"
			onClick={() => navigate('/')}
		>
			Return to your account
		</Button>
	);
};

export const getCancellationSummaryWithReturnButton =
	(body: ReactNode, excludeReturnButton?: boolean) => () =>
		(
			<div>
				{body}
				{!excludeReturnButton && <ReturnToAccountButton />}
			</div>
		);

const getCaseUpdatingCancellationSummary =
	(
		productType: ProductTypeWithCancellationFlow,
		productDetailBeforeCancelling: ProductDetail,
		eligableForOffer?: boolean,
		eligibleForPause?: boolean,
		cancellationReasonId?: CancellationReasonId,
		caseId?: string,
	) =>
	(mdapiResponse: MembersDataApiResponse) => {
		const productDetail = (mdapiResponse.products[0] as ProductDetail) || {
			subscription: {},
		};

		const render = getCancellationSummaryWithReturnButton(
			getCancellationSummary(
				productType,
				productDetail,
				productDetailBeforeCancelling,
				eligableForOffer,
				eligibleForPause,
				cancellationReasonId,
			),
			!!productType.cancellation?.shouldShowReminder || eligibleForPause,
		);
		return caseId ? (
			<CaseUpdateAsyncLoader
				fetch={getCaseUpdateWithCancelOutcomeFunc(
					caseId,
					productDetail,
				)}
				render={render}
				loadingMessage="Finalising your cancellation..."
			/>
		) : (
			render()
		);
	};

// TODO consider returning case number from API and displaying
const escalatedConfirmationBody = (
	<p>
		Your cancellation request has been successfully submitted. Our customer
		service team will try their best to contact you as soon as possible to
		confirm the cancellation and refund any credit you are owed.
	</p>
);

interface ExecuteCancellationProps {
	productDetail: CancellationContextInterface['productDetail'];
	productType: CancellationContextInterface['productType'];
}

interface LegacyExecuteCancellationProps extends ExecuteCancellationProps {
	routerState: RouterState;
	cancellationReasonId?: CancellationReasonId;
}

const LegacyExecuteCancellation = ({
	productDetail,
	productType,
	routerState,
	cancellationReasonId,
}: LegacyExecuteCancellationProps) => {
	const selectedReasonId = routerState.selectedReasonId;
	const caseId = routerState.caseId;
	const cancellationPolicy = routerState.cancellationPolicy;
	const holidayStops = routerState.holidayStops;
	const deliveryCredits = routerState.deliveryCredits;
	const eligibleForFreePeriodOffer = routerState.eligibleForFreePeriodOffer;
	const eligibleForPause = routerState.eligibleForPause;
	const productHasReasonSelection = productType.cancellation.reasons?.length
		? true
		: false;

	const skipSaveOffer = !!productType.cancellation.reasons?.find(
		(reason) => reason.reasonId === selectedReasonId,
	)?.skipSaveOffer;

	if (productHasReasonSelection && (!selectedReasonId || !caseId)) {
		return <Navigate to="../" />;
	}

	const alternativeIsOffer = productType.productType === 'supporterplus';
	const alternativeIsPause = productType.productType === 'contributions';
	const escalationCauses = generateEscalationCausesList({
		isEffectiveToday: cancellationPolicy === cancellationEffectiveToday,
		hasOutstandingHolidayStops: !!holidayStops && holidayStops.length > 0,
		hasOutstandingDeliveryProblemCredits:
			!!deliveryCredits && deliveryCredits.length > 0,
	});

	const useProgressStepper =
		(featureSwitches.supporterplusCancellationOffer &&
			productType.productType === 'supporterplus') ||
		(featureSwitches.contributionCancellationPause &&
			productType.productType === 'contributions');

	return (
		<>
			{(alternativeIsOffer && !eligibleForFreePeriodOffer) ||
				(alternativeIsPause && !eligibleForPause && (
					<>
						{useProgressStepper ? (
							<ProgressStepper
								steps={
									!skipSaveOffer
										? [{}, {}, {}, { isCurrentStep: true }]
										: [{}, {}, { isCurrentStep: true }]
								}
								additionalCSS={css`
									margin: ${space[5]}px 0 ${space[12]}px;
								`}
							/>
						) : (
							<ProgressIndicator
								steps={[
									{ title: 'Reason' },
									{ title: 'Review' },
									{
										title: 'Confirmation',
										isCurrentStep: true,
									},
								]}
								additionalCSS={css`
									margin: ${space[5]}px 0 ${space[12]}px;
								`}
							/>
						)}
					</>
				))}

			{isProduct(productDetail) ? (
				escalationCauses.length > 0 && caseId ? (
					<CaseUpdateAsyncLoader
						fetch={getCaseUpdateFuncForEscalation(
							caseId,
							escalationCauses,
							productDetail.isTestUser,
						)}
						render={getCancellationSummaryWithReturnButton(
							escalatedConfirmationBody,
						)}
						loadingMessage="Requesting your cancellation..."
					/>
				) : (
					<PerformCancelAsyncLoader
						fetch={getCancelFunc(
							productDetail.subscription.subscriptionId,
							productType,
							selectedReasonId,
							productDetail.isTestUser,
							createProductDetailFetcher(
								productType.allProductsProductTypeFilterString,
								productDetail.subscription.subscriptionId,
							),
						)}
						render={getCaseUpdatingCancellationSummary(
							productType,
							productDetail,
							eligibleForFreePeriodOffer,
							eligibleForPause,
							cancellationReasonId,
							caseId,
						)}
						loadingMessage="Performing your cancellation..."
					/>
				)
			) : (
				<GenericErrorScreen loggingMessage="invalid product detail to cancel" />
			)}
		</>
	);
};

export const ExecuteCancellation = () => {
	const location = useLocation();
	const routerState = location.state as RouterState | null;
	const { productDetail, productType } = useCancellationContext();
	const cancellationReasonId = useContext(CancellationReasonContext);

	if (
		isGuardianAdLiteProduct(productType) &&
		isSelfServeCancellationJourneyEnabled(productType, productDetail)
	) {
		return <Navigate to=".." />;
	}

	if (isSelfServeCancellationJourneyEnabled(productType, productDetail)) {
		return (
			<SelfServeCancellationExecute
				productDetail={productDetail}
				productType={productType}
			/>
		);
	}

	if (!routerState) {
		return <Navigate to="../" />;
	}

	return (
		<LegacyExecuteCancellation
			productDetail={productDetail}
			productType={productType}
			routerState={routerState}
			cancellationReasonId={cancellationReasonId}
		/>
	);
};
