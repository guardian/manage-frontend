import { css } from '@emotion/react';
import {
	from,
	headlineBold24,
	headlineBold28,
	space,
	textSans15,
	textSans17,
} from '@guardian/source/foundations';
import { Button } from '@guardian/source/react-components';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccountStore } from '@/client/stores/AccountStore';
import { useSelfServeCancellationStore } from '@/client/stores/SelfServeCancellationStore';
import { fetchWithDefaultParameters } from '@/client/utilities/fetch';
import { createProductDetailFetcher } from '@/client/utilities/productUtils';
import {
	cancellationFormatDate,
	DATE_FNS_LONG_OUTPUT_FORMAT,
} from '@/shared/dates';
import { MDA_TEST_USER_HEADER } from '@/shared/productResponse';
import { GenericErrorScreen } from '../../../shared/GenericErrorScreen';
import { DefaultLoadingView } from '../../shared/asyncComponents/DefaultLoadingView';
import { useCancellationContext } from '../CancellationContainer';
import {
	getAdLiteCancellationCopy,
	getProgressCopy,
} from './selfServeCancellationCopy';

type AdLiteCancellationPhase = 'confirm' | 'cancelling' | 'confirmed' | 'error';

interface SelfServeCancellationAdLiteProps {
	initialPhase?: 'confirm' | 'confirmed';
}

const headingCss = css`
	${headlineBold24}
	margin: ${space[5]}px 0 ${space[2]}px;

	${from.tablet} {
		${headlineBold28}
		margin: ${space[10]}px 0 ${space[3]}px;
	}
`;

const bodyCss = css`
	${textSans15};
	margin: 0;

	p {
		margin: 0;
	}

	p + p {
		margin-top: ${space[3]}px;
	}

	${from.tablet} {
		${textSans17};
	}
`;

const ctaContainerCss = css`
	margin-top: ${space[5]}px;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: ${space[3]}px;

	${from.tablet} {
		flex-direction: row;
		margin-top: ${space[6]}px;
	}
`;

const returnButtonCss = css`
	margin-top: ${space[5]}px;
`;

export const SelfServeCancellationAdLite = ({
	initialPhase = 'confirm',
}: SelfServeCancellationAdLiteProps) => {
	const navigate = useNavigate();
	const { productDetail, productType } = useCancellationContext();
	const { getUser } = useAccountStore();
	const cancellationMode =
		useSelfServeCancellationStore((state) => state.cancellationMode) ??
		'hard';
	const cancellationEffectiveDate = useSelfServeCancellationStore(
		(state) => state.cancellationEffectiveDate,
	);
	const willRefund = useSelfServeCancellationStore(
		(state) => state.willRefund,
	);
	const [phase, setPhase] = useState<AdLiteCancellationPhase>(
		initialPhase === 'confirmed' ? 'confirmed' : 'confirm',
	);
	const copy = getAdLiteCancellationCopy();
	const progressCopy = getProgressCopy(productDetail);

	const confirmCancellation = async () => {
		setPhase('cancelling');
		try {
			const response = await fetchWithDefaultParameters(
				`/api/subscriptions/${productDetail.subscription.subscriptionId}/cancel`,
				{
					method: 'POST',
					body: JSON.stringify({}),
					headers: {
						'Content-Type': 'application/json',
						[MDA_TEST_USER_HEADER]: `${productDetail.isTestUser}`,
					},
				},
			);
			if (!response.ok) {
				throw new Error(
					`Cancellation failed with status ${response.status}`,
				);
			}
			const refreshed = await createProductDetailFetcher(
				productType.allProductsProductTypeFilterString,
				productDetail.subscription.subscriptionId,
			)();
			if (!refreshed.ok) {
				throw new Error(
					`Cancellation failed with status ${refreshed.status}`,
				);
			}
			setPhase('confirmed');
		} catch {
			setPhase('error');
		}
	};

	if (phase === 'cancelling') {
		return (
			<DefaultLoadingView
				loadingMessage={progressCopy.performingCancellation}
			/>
		);
	}

	if (phase === 'error') {
		return (
			<GenericErrorScreen loggingMessage="Failed to cancel the Guardian Ad-Lite subscription" />
		);
	}

	if (phase === 'confirmed') {
		const confirmationEmail = getUser()?.email || copy.fallbackEmail;
		const cancellationDate =
			cancellationMode === 'soft' &&
			cancellationEffectiveDate &&
			cancellationEffectiveDate !== 'now'
				? cancellationFormatDate(
						cancellationEffectiveDate,
						DATE_FNS_LONG_OUTPUT_FORMAT,
				  )
				: copy.fallbackCancellationDate;
		let effectiveCopy = copy.hardEffective;
		if (cancellationMode === 'soft') {
			effectiveCopy = copy.softEffective(cancellationDate);
		} else if (willRefund) {
			effectiveCopy = copy.hardEffectiveWithRefund;
		}

		return (
			<>
				<h2 css={headingCss}>{copy.successHeading}</h2>
				<div css={bodyCss}>
					<p>{effectiveCopy}</p>
					<p>
						{copy.confirmationEmailLeadIn} {confirmationEmail}
						{copy.confirmationEmailTail}
					</p>
				</div>
				<Button
					cssOverrides={returnButtonCss}
					onClick={() => navigate('/')}
				>
					{copy.returnToAccount}
				</Button>
			</>
		);
	}

	return (
		<>
			<h2 css={headingCss}>{copy.confirmHeading}</h2>
			<div css={bodyCss}>
				<p>{copy.confirmBody}</p>
			</div>
			<div css={ctaContainerCss}>
				<Button onClick={() => void confirmCancellation()}>
					{copy.confirmCta}
				</Button>
				<Button priority="secondary" onClick={() => navigate('/')}>
					{copy.keepSubscription}
				</Button>
			</div>
		</>
	);
};
