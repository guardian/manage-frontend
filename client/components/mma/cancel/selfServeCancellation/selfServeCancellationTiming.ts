export type SelfServeCancellationMode = 'soft' | 'hard';

export interface SelfServeCancellationTiming {
	cancellationMode: SelfServeCancellationMode;
	cancellationEffectiveDate: string | null;
	willRefund: boolean;
}

export type CancellationPreviewResponse =
	| { type: 'immediate'; willRefund: boolean }
	| { type: 'scheduled'; accessEndDate: string };

export const cancellationModeFromEffectiveDate = (
	cancellationEffectiveDate?: string | null,
): SelfServeCancellationMode => {
	const value = cancellationEffectiveDate?.trim();
	if (!value || value === 'now') {
		return 'hard';
	}
	return 'soft';
};

export const immediateCancellationTiming = (): SelfServeCancellationTiming => ({
	cancellationMode: 'hard',
	cancellationEffectiveDate: 'now',
	willRefund: false,
});

export const isCancellationPreviewResponse = (
	value: unknown,
): value is CancellationPreviewResponse => {
	if (!value || typeof value !== 'object') {
		return false;
	}
	const preview = value as Partial<CancellationPreviewResponse>;
	if (preview.type === 'immediate') {
		return typeof preview.willRefund === 'boolean';
	}
	if (preview.type === 'scheduled') {
		return (
			typeof preview.accessEndDate === 'string' &&
			preview.accessEndDate.trim().length > 0
		);
	}
	return false;
};

export const timingFromCancellationPreview = (
	preview: CancellationPreviewResponse,
): SelfServeCancellationTiming => {
	if (preview.type === 'scheduled') {
		return {
			cancellationMode: 'soft',
			cancellationEffectiveDate: preview.accessEndDate,
			willRefund: false,
		};
	}
	return {
		cancellationMode: 'hard',
		cancellationEffectiveDate: 'now',
		willRefund: preview.willRefund,
	};
};
