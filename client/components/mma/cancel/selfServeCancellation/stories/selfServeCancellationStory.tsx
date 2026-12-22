import type { StoryObj } from '@storybook/react';
import { http, HttpResponse } from 'msw';
import { Route } from 'react-router-dom';
import { CancellationContainer } from '@/client/components/mma/cancel/CancellationContainer';
import { CancellationReasonReview } from '@/client/components/mma/cancel/CancellationReasonReview';
import { CancellationReasonSelection } from '@/client/components/mma/cancel/CancellationReasonSelection';
import { SelfServeCancellationOfferConfirmed } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationOfferConfirmed';
import { SelfServeCancellationOfferReview } from '@/client/components/mma/cancel/selfServeCancellation/selfServeCancellationOfferReview';
import { ConfirmCancellation } from '@/client/components/mma/cancel/stages/ConfirmCancellation';
import { ExecuteCancellation } from '@/client/components/mma/cancel/stages/ExecuteCancellation';
import { toMembersDataApiResponse } from '@/client/fixtures/mdapiResponse';
import { useAccountStore } from '@/client/stores/AccountStore';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import type { DiscountPreviewResponse } from '@/client/utilities/discountPreview';
import { featureSwitches } from '@/shared/featureSwitches';
import type { ProductDetail } from '@/shared/productResponse';
import { PRODUCT_TYPES, type ProductType } from '@/shared/productTypes';

// Storybook has no URL param, so turn the self-serve journey on for these stories.
featureSwitches.selfServeCancellation = true;

// Reasons lists are shuffled. Sort them so Chromatic snapshots stay stable.
const sortCancellationReasons = (productType: ProductType) => {
	productType.cancellation?.reasons?.sort((a, b) =>
		a.reasonId.localeCompare(b.reasonId),
	);
};

sortCancellationReasons(PRODUCT_TYPES.homedelivery);
sortCancellationReasons(PRODUCT_TYPES.contributions);
sortCancellationReasons(PRODUCT_TYPES.supporterplus);
sortCancellationReasons(PRODUCT_TYPES.digipack);

export interface SelfServeCancellationStoryProduct {
	productType: ProductType;
	productDetail: ProductDetail;
}

type ReviewVariant = 'soft' | 'hard' | 'hardWithCredit';

const reader = {
	firstName: 'test',
	lastName: 'name',
	email: 'test@test.com',
};

export const withReader = (
	productDetail: ProductDetail,
	country?: string,
): ProductDetail => ({
	...productDetail,
	billingCountry: country ?? productDetail.billingCountry,
	subscription: {
		...productDetail.subscription,
		deliveryAddress: productDetail.subscription.deliveryAddress
			? {
					...productDetail.subscription.deliveryAddress,
					country:
						country ??
						productDetail.subscription.deliveryAddress.country,
			  }
			: undefined,
		account: { accountName: reader.firstName },
	},
});

const seedReader = (productDetail: ProductDetail) => {
	useAccountStore.getState().setMdapiResponse({
		user: reader,
		products: [productDetail],
	});
};

const seedJourney = (hasOutstandingCredit: boolean) => {
	const state = useSelfServeCancellationStore.getState();
	if (!state.cancellationMode) {
		return false;
	}
	const creditIsReady = hasOutstandingCredit
		? !!state.holidayStops?.length
		: !state.holidayStops?.length;
	if (state.caseId === 'caseId' && creditIsReady) {
		return true;
	}
	useSelfServeCancellationStore.setState({
		selectedReasonId: 'mma_editorial',
		cancellationFeedback: '',
		caseId: 'caseId',
		holidayStops: hasOutstandingCredit ? [{}] : [],
		deliveryCredits: [],
	});
	return true;
};

const cancellationDate = (variant: ReviewVariant) =>
	variant === 'soft' ? '2026-06-01' : 'now';

// These stories pin the variant so the soft and hard screens can both be
// reviewed. The loader also reads timing from the cancellation preview.
const pinCancellationTiming = (variant: ReviewVariant, willRefund = false) => {
	useSelfServeCancellationStore.getState().setCancellationTiming({
		cancellationMode: variant === 'soft' ? 'soft' : 'hard',
		cancellationEffectiveDate: cancellationDate(variant),
		willRefund: variant === 'soft' ? false : willRefund,
	});
};

export const cancellationPreviewHandler = (
	variant: 'soft' | 'hard',
	willRefund = false,
) =>
	http.post('/api/subscriptions/:subscriptionName/preview-cancellation', () =>
		HttpResponse.json(
			variant === 'soft'
				? { type: 'scheduled', accessEndDate: '2026-06-01' }
				: { type: 'immediate', willRefund },
		),
	);

const previewVariant = (variant: ReviewVariant): 'soft' | 'hard' =>
	variant === 'soft' ? 'soft' : 'hard';

const containerParameters = ({
	productType,
	productDetail,
}: SelfServeCancellationStoryProduct) => ({
	reactRouter: {
		state: { productDetail },
		container: <CancellationContainer productType={productType} />,
	},
});

export const reasonsStory = (
	product: SelfServeCancellationStoryProduct,
): StoryObj<typeof CancellationReasonSelection> => ({
	name: 'Reasons',
	render: () => {
		seedReader(product.productDetail);
		return <CancellationReasonSelection />;
	},
	parameters: {
		msw: [cancellationPreviewHandler('soft')],
		...containerParameters(product),
	},
});

export const pauseStory = (
	product: SelfServeCancellationStoryProduct,
	name = 'Pause',
): StoryObj<typeof CancellationReasonReview> => ({
	name,
	render: () => {
		seedReader(product.productDetail);
		seedJourney(false);
		return <CancellationReasonReview />;
	},
	parameters: {
		msw: [
			cancellationPreviewHandler('soft'),
			http.post('/api/case', () => HttpResponse.json({ id: 'caseId' })),
			http.get('/api/holidays/**', () =>
				HttpResponse.json({ publicationsToRefund: [] }),
			),
			http.get('/api/delivery-records/**', () =>
				HttpResponse.json({ results: [] }),
			),
		],
		...containerParameters(product),
	},
});

export const discountOfferStory = (
	product: SelfServeCancellationStoryProduct,
	preview: DiscountPreviewResponse,
	name = 'Discount offer',
): StoryObj<typeof CancellationReasonReview> => ({
	name,
	render: () => {
		seedReader(product.productDetail);
		seedJourney(false);
		return <CancellationReasonReview />;
	},
	parameters: {
		msw: [
			cancellationPreviewHandler('hard'),
			http.post('/api/case', () => HttpResponse.json({ id: 'caseId' })),
			http.post('/api/discounts/preview-discount', () =>
				HttpResponse.json(preview),
			),
			http.post(
				'/api/discounts/apply-discount',
				() => new HttpResponse(null, { status: 200 }),
			),
			http.patch('/api/case/**', () =>
				HttpResponse.json({ id: 'caseId' }),
			),
		],
		...containerParameters(product),
		reactRouter: {
			...containerParameters(product).reactRouter,
			location: `/cancel/${product.productType.urlPart}/review`,
			path: `/cancel/${product.productType.urlPart}`,
			storyPath: 'review',
			routes: (
				<>
					<Route
						path="offer-review"
						element={<SelfServeCancellationOfferReview />}
					/>
					<Route
						path="offer-confirmed"
						element={<SelfServeCancellationOfferConfirmed />}
					/>
					<Route
						path="confirm"
						element={<div>Continue to cancel</div>}
					/>
				</>
			),
		},
	},
});

export const offerReviewStory = (
	product: SelfServeCancellationStoryProduct,
	preview: DiscountPreviewResponse,
	name: string,
): StoryObj<typeof SelfServeCancellationOfferReview> => ({
	name,
	render: () => {
		seedReader(product.productDetail);
		return <SelfServeCancellationOfferReview />;
	},
	parameters: {
		...containerParameters(product),
		reactRouter: {
			...containerParameters(product).reactRouter,
			state: {
				productDetail: product.productDetail,
				...preview,
				caseId: 'caseId',
			},
		},
	},
});

export const offerConfirmedStory = (
	product: SelfServeCancellationStoryProduct,
	preview: DiscountPreviewResponse,
	name = 'Offer confirmed',
): StoryObj<typeof SelfServeCancellationOfferConfirmed> => ({
	name,
	render: () => {
		seedReader(product.productDetail);
		useSelfServeCancellationStore.setState({
			selectedReasonId: 'mma_editorial',
			cancellationFeedback: '',
		});
		return <SelfServeCancellationOfferConfirmed />;
	},
	parameters: {
		msw: [
			http.patch('/api/case/**', () =>
				HttpResponse.json({ id: 'caseId' }),
			),
		],
		...containerParameters(product),
		reactRouter: {
			...containerParameters(product).reactRouter,
			state: {
				productDetail: product.productDetail,
				...preview,
				caseId: 'caseId',
			},
		},
	},
});

export const reviewStory = (
	product: SelfServeCancellationStoryProduct,
	variant: ReviewVariant,
	willRefund = false,
): StoryObj<typeof ConfirmCancellation> => ({
	name:
		variant === 'soft'
			? 'Review, soft'
			: variant === 'hard'
			? 'Review, hard'
			: 'Review, hard with credit',
	render: () => {
		seedReader(product.productDetail);
		pinCancellationTiming(variant, willRefund);
		if (!seedJourney(variant === 'hardWithCredit')) {
			return <></>;
		}
		return <ConfirmCancellation />;
	},
	parameters: {
		msw: [cancellationPreviewHandler(previewVariant(variant), willRefund)],
		...containerParameters(product),
	},
});

export const confirmedStory = (
	product: SelfServeCancellationStoryProduct,
	mode: 'soft' | 'hard',
	willRefund = false,
): StoryObj<typeof ExecuteCancellation> => ({
	name: mode === 'soft' ? 'Confirmed, soft' : 'Confirmed, hard',
	render: () => {
		seedReader(product.productDetail);
		pinCancellationTiming(mode, willRefund);
		if (!seedJourney(false)) {
			return <></>;
		}
		return <ExecuteCancellation />;
	},
	parameters: {
		msw: [
			cancellationPreviewHandler(mode, willRefund),
			http.patch('/api/case/**', () =>
				HttpResponse.json({ id: 'caseId' }),
			),
			http.get('/api/me/mma/**', () =>
				HttpResponse.json(
					toMembersDataApiResponse(product.productDetail),
				),
			),
			http.post(
				'/api/cancel/**',
				() => new HttpResponse(null, { status: 201 }),
			),
			http.post('/api/subscriptions/:subscriptionName/cancel', () =>
				HttpResponse.json({
					type: 'immediate',
					willRefund: false,
				}),
			),
			http.post(
				'/api/supporter-plus-cancel/**',
				() => new HttpResponse(null, { status: 200 }),
			),
		],
		...containerParameters(product),
	},
});

export const escalatedStory = (
	product: SelfServeCancellationStoryProduct,
): StoryObj<typeof ExecuteCancellation> => ({
	name: 'Confirmed, escalated',
	render: () => {
		seedReader(product.productDetail);
		if (!seedJourney(true)) {
			return <></>;
		}
		return <ExecuteCancellation />;
	},
	parameters: {
		msw: [
			cancellationPreviewHandler('hard'),
			http.patch('/api/case/**', () =>
				HttpResponse.json({ id: 'caseId' }),
			),
		],
		...containerParameters(product),
	},
});
