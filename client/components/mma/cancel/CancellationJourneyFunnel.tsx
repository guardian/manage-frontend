import { Navigate, useLocation } from 'react-router-dom';
import { hasCancellationFlow } from '@/client/utilities/productUtils';
import { featureSwitches } from '@/shared/featureSwitches';
import {
	getSpecificProductTypeFromProductKey,
	isPaidSubscriptionPlan,
} from '@/shared/productResponse';
import type { ProductTypeKeys } from '@/shared/productTypes';
import { GROUPED_PRODUCT_TYPES } from '@/shared/productTypes';
import { useCancellationContext } from './CancellationContainer';
import type { CancellationRouterState } from './CancellationContainer';
import { CancellationReasonSelection } from './CancellationReasonSelection';
import { ContactUsToCancel } from './ContactUsToCancel';
import { SelfServeCancellationAdLite } from './selfServeCancellation/selfServeCancellationAdLite';
import {
	cancelsWithoutSelfServeFlag,
	isCancellationEntryOpen,
	isGuardianAdLiteProduct,
	isSelfServeCancellationJourneyEnabled,
} from './selfServeCancellation/selfServeCancellationFeature';

function productHasEarlySaveJourney(productTypeKey: ProductTypeKeys): boolean {
	return (
		productTypeKey === 'membership' ||
		(featureSwitches.digisubSave && productTypeKey === 'digipack')
	);
}

export const CancellationJourneyFunnel = () => {
	const location = useLocation();
	const routerState = location.state as CancellationRouterState;

	const cancellationContext = useCancellationContext();

	const productDetail = cancellationContext.productDetail;
	if (!productDetail) {
		return <Navigate to="/" />;
	}

	const productType = getSpecificProductTypeFromProductKey(
		productDetail.mmaProductKey,
	);
	const productTypeKey = productType.productType;

	const possiblePaidPlan = productDetail.subscription.currentPlans[0];
	const qmEventId = 184;
	const qmIsConversionEvent = 0;
	const qmEvent = [
		'cancellation start',
		productType.friendlyName,
		isPaidSubscriptionPlan(possiblePaidPlan) &&
			`billing period: ${possiblePaidPlan.billingPeriod}`,
	].filter(Boolean);
	window.QuantumMetricAPI?.sendEvent(
		qmEventId,
		qmIsConversionEvent,
		qmEvent.join(' | '),
	);

	if (
		!routerState?.dontShowOffer &&
		productHasEarlySaveJourney(productTypeKey) &&
		!isSelfServeCancellationJourneyEnabled(productType, productDetail)
	) {
		return <Navigate to="./landing" state={{ ...routerState }} />;
	}

	const blockedBySelfServeFlag =
		!productDetail.selfServiceCancellation.isAllowed &&
		!cancelsWithoutSelfServeFlag(productType, productDetail);

	if (
		blockedBySelfServeFlag ||
		!hasCancellationFlow(productType) ||
		!isCancellationEntryOpen(productType)
	) {
		return (
			<ContactUsToCancel
				selfServiceCancellation={productDetail.selfServiceCancellation}
				subscriptionId={productDetail.subscription.subscriptionId}
				groupedProductType={
					GROUPED_PRODUCT_TYPES[productType.groupedProductType]
				}
			/>
		);
	}

	if (
		isGuardianAdLiteProduct(productType) &&
		isSelfServeCancellationJourneyEnabled(productType, productDetail)
	) {
		return <SelfServeCancellationAdLite />;
	}

	if (
		hasCancellationFlow(productType) &&
		!productType.cancellation?.reasons
	) {
		return <Navigate to="./confirm" state={{ ...routerState }} />;
	}

	return <CancellationReasonSelection />;
};
