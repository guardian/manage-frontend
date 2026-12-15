import { guardianWeeklyPaidByCard } from '@/client/fixtures/productBuilder/testProducts';
import { featureSwitches } from '@/shared/featureSwitches';
import type { ProductDetail } from '@/shared/productResponse';
import { PRODUCT_TYPES } from '@/shared/productTypes';
import { CANCELLATION_REASONS } from '../../cancellationReasonsCatalogue';
import {
	cancelsWithoutSelfServeFlag,
	isAllAccessDigitalProduct,
	isCancellationEntryOpen,
	isDigitalPlusProduct,
	isGuardianAdLiteProduct,
	isRecurringContributionProduct,
	isSelfServeCancellationJourneyEnabled,
	usesCancellationPreview,
} from '../selfServeCancellationFeature';

const weeklyIn = (country: string): ProductDetail => {
	const productDetail = guardianWeeklyPaidByCard();
	if (productDetail.subscription.deliveryAddress) {
		productDetail.subscription.deliveryAddress.country = country;
	}
	productDetail.billingCountry = country;
	return productDetail;
};

describe('self-serve cancellation feature flag', () => {
	const originalFlag = featureSwitches.selfServeCancellation;

	afterEach(() => {
		featureSwitches.selfServeCancellation = originalFlag;
	});

	it('keeps Guardian Weekly outside the UK on the self-serve journey without the flag', () => {
		featureSwitches.selfServeCancellation = false;
		const unitedStates = weeklyIn('United States');
		expect(
			isSelfServeCancellationJourneyEnabled(
				PRODUCT_TYPES.guardianweekly,
				unitedStates,
			),
		).toBe(true);
		expect(
			cancelsWithoutSelfServeFlag(
				PRODUCT_TYPES.guardianweekly,
				unitedStates,
			),
		).toBe(true);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.guardianweekly)).toBe(
			true,
		);
	});

	it('keeps UK Guardian Weekly on the previous path until the flag is on', () => {
		const unitedKingdom = weeklyIn('United Kingdom');
		featureSwitches.selfServeCancellation = false;
		expect(
			isSelfServeCancellationJourneyEnabled(
				PRODUCT_TYPES.guardianweekly,
				unitedKingdom,
			),
		).toBe(false);
		expect(
			cancelsWithoutSelfServeFlag(
				PRODUCT_TYPES.guardianweekly,
				unitedKingdom,
			),
		).toBe(false);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.guardianweekly)).toBe(
			true,
		);

		featureSwitches.selfServeCancellation = true;
		expect(
			isSelfServeCancellationJourneyEnabled(
				PRODUCT_TYPES.guardianweekly,
				unitedKingdom,
			),
		).toBe(true);
		expect(
			cancelsWithoutSelfServeFlag(
				PRODUCT_TYPES.guardianweekly,
				unitedKingdom,
			),
		).toBe(true);
	});

	it('keeps the voucher cancel button, and the old journey, until the flag is on', () => {
		featureSwitches.selfServeCancellation = false;
		expect(isCancellationEntryOpen(PRODUCT_TYPES.voucher)).toBe(true);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.voucherobserver)).toBe(
			true,
		);
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.voucher),
		).toBe(false);

		featureSwitches.selfServeCancellation = true;
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.voucher),
		).toBe(true);
		expect(PRODUCT_TYPES.voucher.cancellation?.reasons).toBe(
			CANCELLATION_REASONS.voucher,
		);
		expect(PRODUCT_TYPES.voucherplusdigital.cancellation?.reasons).toBe(
			CANCELLATION_REASONS.voucher,
		);
		expect(PRODUCT_TYPES.voucherobserver.cancellation?.reasons).toBe(
			CANCELLATION_REASONS.voucher,
		);
		expect(PRODUCT_TYPES.homedelivery.cancellation?.reasons).toBe(
			CANCELLATION_REASONS.printProducts,
		);
	});

	it.each([
		['homedelivery', PRODUCT_TYPES.homedelivery],
		['homedeliveryplusdigital', PRODUCT_TYPES.homedeliveryplusdigital],
		['nationaldelivery', PRODUCT_TYPES.nationaldelivery],
		[
			'nationaldeliveryplusdigital',
			PRODUCT_TYPES.nationaldeliveryplusdigital,
		],
		['observer', PRODUCT_TYPES.observer],
		['digitalvoucher', PRODUCT_TYPES.digitalvoucher],
		['digitalvoucherplusdigital', PRODUCT_TYPES.digitalvoucherplusdigital],
		['digitalvoucherobserver', PRODUCT_TYPES.digitalvoucherobserver],
	] as const)(
		'hides the new cancel entry for %s until the flag is present',
		(_name, productType) => {
			featureSwitches.selfServeCancellation = false;
			expect(isCancellationEntryOpen(productType)).toBe(false);
			expect(isSelfServeCancellationJourneyEnabled(productType)).toBe(
				false,
			);

			featureSwitches.selfServeCancellation = true;
			expect(isCancellationEntryOpen(productType)).toBe(true);
			expect(isSelfServeCancellationJourneyEnabled(productType)).toBe(
				true,
			);
		},
	);

	it('ignores the members-data-api self-serve flag for these products', () => {
		featureSwitches.selfServeCancellation = false;
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.homedelivery)).toBe(
			true,
		);
		expect(
			cancelsWithoutSelfServeFlag(PRODUCT_TYPES.homedeliveryplusdigital),
		).toBe(true);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.voucher)).toBe(true);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.digitalvoucher)).toBe(
			true,
		);
		expect(
			cancelsWithoutSelfServeFlag(
				PRODUCT_TYPES.guardianweekly,
				weeklyIn('Australia'),
			),
		).toBe(true);
		expect(
			cancelsWithoutSelfServeFlag(
				PRODUCT_TYPES.guardianweekly,
				weeklyIn('United Kingdom'),
			),
		).toBe(false);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.tierthree)).toBe(
			false,
		);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.digipack)).toBe(false);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.supporterplus)).toBe(
			false,
		);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.contributions)).toBe(
			false,
		);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.guardianadlite)).toBe(
			false,
		);
	});

	it('opens all-access digital self-serve only while the feature param is on', () => {
		featureSwitches.selfServeCancellation = false;
		expect(isAllAccessDigitalProduct(PRODUCT_TYPES.supporterplus)).toBe(
			true,
		);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.supporterplus)).toBe(true);
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.supporterplus),
		).toBe(false);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.supporterplus)).toBe(
			false,
		);

		featureSwitches.selfServeCancellation = true;
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.supporterplus),
		).toBe(true);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.supporterplus)).toBe(
			true,
		);
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.tierthree),
		).toBe(false);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.tierthree)).toBe(
			false,
		);
		expect(
			PRODUCT_TYPES.supporterplus.cancellation
				?.usesSelfServeCancellationFlow,
		).toBe(true);
		expect(usesCancellationPreview(PRODUCT_TYPES.supporterplus)).toBe(true);
	});

	it('opens Digital Plus self-serve only while the feature param is on', () => {
		featureSwitches.selfServeCancellation = false;
		expect(isDigitalPlusProduct(PRODUCT_TYPES.digipack)).toBe(true);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.digipack)).toBe(true);
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.digipack),
		).toBe(false);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.digipack)).toBe(false);

		featureSwitches.selfServeCancellation = true;
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.digipack),
		).toBe(true);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.digipack)).toBe(true);
		expect(
			PRODUCT_TYPES.digipack.cancellation?.usesSelfServeCancellationFlow,
		).toBe(true);
		expect(PRODUCT_TYPES.digipack.cancellation?.reasons).toBe(
			CANCELLATION_REASONS.digipack,
		);
		expect(usesCancellationPreview(PRODUCT_TYPES.digipack)).toBe(true);
	});

	it('opens Guardian Ad-Lite self-serve only while the feature param is on', () => {
		featureSwitches.selfServeCancellation = false;
		expect(isGuardianAdLiteProduct(PRODUCT_TYPES.guardianadlite)).toBe(
			true,
		);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.guardianadlite)).toBe(
			true,
		);
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.guardianadlite),
		).toBe(false);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.guardianadlite)).toBe(
			false,
		);

		featureSwitches.selfServeCancellation = true;
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.guardianadlite),
		).toBe(true);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.guardianadlite)).toBe(
			true,
		);
		expect(
			PRODUCT_TYPES.guardianadlite.cancellation
				?.usesSelfServeCancellationFlow,
		).toBe(true);
		expect(
			PRODUCT_TYPES.guardianadlite.cancellation?.reasons,
		).toBeUndefined();
		expect(usesCancellationPreview(PRODUCT_TYPES.guardianadlite)).toBe(
			true,
		);
	});

	it('opens recurring contribution self-serve only while the feature param is on', () => {
		featureSwitches.selfServeCancellation = false;
		expect(
			isRecurringContributionProduct(PRODUCT_TYPES.contributions),
		).toBe(true);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.contributions)).toBe(true);
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.contributions),
		).toBe(false);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.contributions)).toBe(
			false,
		);

		featureSwitches.selfServeCancellation = true;
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.contributions),
		).toBe(true);
		expect(cancelsWithoutSelfServeFlag(PRODUCT_TYPES.contributions)).toBe(
			true,
		);
		expect(
			PRODUCT_TYPES.contributions.cancellation
				?.usesSelfServeCancellationFlow,
		).toBe(true);
		expect(usesCancellationPreview(PRODUCT_TYPES.contributions)).toBe(true);
	});

	it('does not gate products outside the self-serve rollout', () => {
		featureSwitches.selfServeCancellation = false;
		expect(isCancellationEntryOpen(PRODUCT_TYPES.tierthree)).toBe(true);
		expect(
			isSelfServeCancellationJourneyEnabled(PRODUCT_TYPES.tierthree),
		).toBe(false);
		expect(isCancellationEntryOpen(PRODUCT_TYPES.digipack)).toBe(true);
	});
});
