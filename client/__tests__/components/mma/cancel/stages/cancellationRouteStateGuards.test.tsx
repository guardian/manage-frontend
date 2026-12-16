import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import type { ProductTypeWithCancellationFlow } from '../../../../../../shared/productTypes';
import { PRODUCT_TYPES } from '../../../../../../shared/productTypes';
import {
	CancellationContext,
	CancellationPageTitleContext,
} from '../../../../../components/mma/cancel/CancellationContainer';
import { CancellationReasonContext } from '../../../../../components/mma/cancel/cancellationContexts';
import { ConfirmCancellation } from '../../../../../components/mma/cancel/stages/ConfirmCancellation';
import { ExecuteCancellation } from '../../../../../components/mma/cancel/stages/ExecuteCancellation';
import { monthlyContributionPaidByCard } from '../../../../../fixtures/productBuilder/testProducts';
import { useSelfServeCancellationStore } from '../../../../../stores/SelfServeCancellationStore';

const renderWithCancellationContext = (initialPath: string) => {
	const productDetail = monthlyContributionPaidByCard();
	const productType =
		PRODUCT_TYPES.contributions as ProductTypeWithCancellationFlow;

	return render(
		<MemoryRouter initialEntries={[initialPath]}>
			<CancellationPageTitleContext.Provider
				value={{ setPageTitle: jest.fn() }}
			>
				<CancellationContext.Provider
					value={{ productDetail, productType }}
				>
					<CancellationReasonContext.Provider value={undefined}>
						<Routes>
							<Route
								path="/cancel/contributions"
								element={
									<>
										<div>Cancellation start page</div>
										<Outlet />
									</>
								}
							>
								<Route
									path="review"
									element={
										<div>Cancellation review page</div>
									}
								/>
								<Route
									path="confirm"
									element={<ConfirmCancellation />}
								/>
								<Route
									path="confirmed"
									element={<ExecuteCancellation />}
								/>
							</Route>
						</Routes>
					</CancellationReasonContext.Provider>
				</CancellationContext.Provider>
			</CancellationPageTitleContext.Provider>
		</MemoryRouter>,
	);
};

describe('Cancellation route state guards', () => {
	beforeEach(() => {
		useSelfServeCancellationStore.getState().clearAll();
	});

	it('sends confirm back to review when the cancellation is not in progress', () => {
		renderWithCancellationContext('/cancel/contributions/confirm');

		expect(
			screen.getByText('Cancellation review page'),
		).toBeInTheDocument();
	});

	it('redirects from execute stage when router state is missing', () => {
		renderWithCancellationContext('/cancel/contributions/confirmed');

		expect(screen.getByText('Cancellation start page')).toBeInTheDocument();
	});
});
