const buildFallbackIndividualItems = (existingVariant: any, itemCount: number) => {
    const existingSoldItemIds = new Set(
        (existingVariant.soldItems || [])
            .filter((itemId: unknown): itemId is string => typeof itemId === 'string' && itemId.length > 0)
    );
    const variantCopy = {
        ...existingVariant,
        individualItems: Array.isArray(existingVariant.individualItems) ? [...existingVariant.individualItems] : [],
        availableItems: [] as string[],
        soldItems: [] as string[]
    };

    for (const item of variantCopy.individualItems) {
        const itemId = typeof item?.id === 'string' ? item.id : '';
        if (!itemId) {
            continue;
        }

        if (item?.sold || existingSoldItemIds.has(itemId)) {
            item.sold = true;
            variantCopy.soldItems.push(itemId);
            continue;
        }

        item.sold = false;
        variantCopy.availableItems.push(itemId);
    }

    const baseIdentifier = existingVariant.barcode || existingVariant.sku || existingVariant.id;

    const existingNumbers = (existingVariant.individualItems || [])
        .map((item: any) => {
            const match = typeof item?.id === 'string' ? item.id.match(/-(\d+)$/) : null;
            return match ? Number(match[1]) : 0;
        })
        .filter((num: number) => Number.isFinite(num) && num > 0);

    let nextItemNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;

    const normalizedQuantity = Math.max(0, Number(existingVariant.quantity) || 0);
    const targetAvailableCount = Math.max(itemCount, normalizedQuantity);
    const targetCount = Math.max(
        variantCopy.individualItems.length,
        targetAvailableCount + variantCopy.soldItems.length
    );

    if (variantCopy.individualItems.length < targetCount) {
        for (let i = variantCopy.individualItems.length; i < targetCount; i++) {
            const itemId = `${existingVariant.id}-item-${nextItemNumber}`;
            const itemBarcode = `${baseIdentifier}-${nextItemNumber}`;

            variantCopy.individualItems.push({
                id: itemId,
                barcode: itemBarcode,
                productStatus: existingVariant.productStatus,
                processor: existingVariant.processor,
                cores: existingVariant.cores,
                ramSlot1: existingVariant.ramSlot1,
                ramSlot2: existingVariant.ramSlot2,
                ramSlot3: existingVariant.ramSlot3,
                ramSlot4: existingVariant.ramSlot4,
                storage: existingVariant.storage,
                storageUpgrade: existingVariant.storageUpgrade,
                graphicsGpu: existingVariant.graphicsGpu,
                resolution: existingVariant.resolution,
                touchscreen: existingVariant.touchscreen,
                webcam: existingVariant.webcam,
                backlitKb: existingVariant.backlitKb,
                fingerprint: existingVariant.fingerprint,
                wifiStandard: existingVariant.wifiStandard,
                portType: existingVariant.portType,
                simNetwork: existingVariant.simNetwork,
                batteryCondition: existingVariant.batteryCondition,
                batteryHealth: existingVariant.batteryHealth,
                batteryCycles: existingVariant.batteryCycles,
                designCapacity: existingVariant.designCapacity,
                fullChargeCap: existingVariant.fullChargeCap,
                os: existingVariant.os,
                keyboardTest: existingVariant.keyboardTest,
                displayTest: existingVariant.displayTest,
                portsTest: existingVariant.portsTest,
                speakerTest: existingVariant.speakerTest,
                micTest: existingVariant.micTest,
                cameraTest: existingVariant.cameraTest,
                bodyAPhoto: existingVariant.bodyAPhoto,
                bodyBPhoto: existingVariant.bodyBPhoto,
                bodyCPhoto: existingVariant.bodyCPhoto,
                bodyDPhoto: existingVariant.bodyDPhoto,
                warranty: existingVariant.warranty,
                serialNumber: existingVariant.serialNumber,
                rfidTag: existingVariant.rfidTag,
                batchNumber: existingVariant.batchNumber,
                expiryDate: existingVariant.expiryDate,
                sold: false,
                location: existingVariant.location,
                condition: existingVariant.condition,
                notes: existingVariant.notes
            });

            variantCopy.availableItems.push(itemId);
            nextItemNumber += 1;
        }
    }

    return variantCopy;
};

const sellIndividualItems = (
    existingVariant: any,
    quantityToSell: number,
    saleId: string,
    branchId: string,
    selectedItemIds?: string[]
) => {
    const variantCopy = { ...existingVariant };
    variantCopy.individualItems = [...(existingVariant.individualItems || [])];
    variantCopy.availableItems = [...(existingVariant.availableItems || [])];
    variantCopy.soldItems = [...(existingVariant.soldItems || [])];

    const hasSelectedItems = Array.isArray(selectedItemIds) && selectedItemIds.length > 0;
    const requestedItemIds = hasSelectedItems ? [...selectedItemIds] : [];
    const itemIdsToSell: string[] = [];
    const unavailableItemIds: string[] = [];
    const branchScopedQuantity = getBranchScopedQuantity(existingVariant, branchId);

    const hasUsableAvailableList = Array.isArray(variantCopy.availableItems) && variantCopy.availableItems.length > 0;
    const shouldRebuildAvailableItems =
        !hasSelectedItems
        && (
            !hasUsableAvailableList
            || variantCopy.availableItems.length < branchScopedQuantity
        );

    if (shouldRebuildAvailableItems) {
        const fallbackVariant = buildFallbackIndividualItems(existingVariant, branchScopedQuantity);
        variantCopy.individualItems = fallbackVariant.individualItems;
        variantCopy.availableItems = fallbackVariant.availableItems;
        variantCopy.soldItems = fallbackVariant.soldItems;
    }

    if (hasSelectedItems) {
        for (const itemId of requestedItemIds) {
            if (itemId && variantCopy.availableItems.includes(itemId)) {
                itemIdsToSell.push(itemId);
            } else if (itemId) {
                unavailableItemIds.push(itemId);
            }
        }
    }

    while (itemIdsToSell.length < quantityToSell && variantCopy.availableItems.length > 0) {
        const candidate = variantCopy.availableItems.find((id: string) => !itemIdsToSell.includes(id));
        if (!candidate) {
            break;
        }
        itemIdsToSell.push(candidate);
    }

    if (itemIdsToSell.length < quantityToSell) {
        const missingCount = quantityToSell - itemIdsToSell.length;
        const missingIds = unavailableItemIds.length > 0 ? ` Missing items: ${unavailableItemIds.join(', ')}` : '';
        throw new Error(`Insufficient available items for variant ${existingVariant?.id || 'unknown'}. Need ${missingCount} more.${missingIds}`);
    }

    for (const itemIdToSell of itemIdsToSell) {
        if (itemIdToSell) {
            const availableIndex = variantCopy.availableItems.indexOf(itemIdToSell);
            if (availableIndex === -1) {
                continue;
            }

            variantCopy.availableItems.splice(availableIndex, 1);
            const itemIndex = variantCopy.individualItems.findIndex((item: any) => item.id === itemIdToSell);
            if (itemIndex !== -1) {
                variantCopy.individualItems[itemIndex].sold = true;
                variantCopy.individualItems[itemIndex].soldDate = new Date();
                variantCopy.individualItems[itemIndex].saleId = saleId;
                variantCopy.soldItems.push(itemIdToSell);
            }
        }
    }

    variantCopy.quantity = Math.max(0, (variantCopy.quantity || 0) - quantityToSell);
    return {
        variant: variantCopy,
        soldItemIds: itemIdsToSell
    };
};

const restockIndividualItems = (existingVariant: any, quantityToRestock: number) => {
    const variantCopy = { ...existingVariant };
    variantCopy.individualItems = [...(existingVariant.individualItems || [])];
    variantCopy.availableItems = [...(existingVariant.availableItems || [])];
    variantCopy.soldItems = [...(existingVariant.soldItems || [])];

    for (let i = 0; i < quantityToRestock && variantCopy.soldItems.length > 0; i++) {
        const itemIdToRestock = variantCopy.soldItems.pop();

        if (itemIdToRestock) {
            const itemIndex = variantCopy.individualItems.findIndex((item: any) => item.id === itemIdToRestock);
            if (itemIndex !== -1) {
                variantCopy.individualItems[itemIndex].sold = false;
                variantCopy.individualItems[itemIndex].soldDate = undefined;
                variantCopy.individualItems[itemIndex].saleId = undefined;
                variantCopy.availableItems.unshift(itemIdToRestock);
            }
        }
    }

    variantCopy.quantity = (variantCopy.quantity || 0) + quantityToRestock;
    return variantCopy;
};

const getBranchScopedQuantity = (variant: any, branchId: string) => {
    if (branchId && branchId !== 'all') {
        const branchQuantity = variant?.branchStock?.[branchId];
        if (typeof branchQuantity === 'number') {
            return branchQuantity;
        }
    }

    return typeof variant?.quantity === 'number' ? variant.quantity : 0;
};

const getTotalQuantityFromBranchStock = (branchStock?: Record<string, unknown>) => {
    const normalizedEntries = Object.values(branchStock || {}).map((value) => {
        const numericValue = Number(value);
        return Number.isFinite(numericValue) ? Math.max(0, numericValue) : 0;
    });

    if (normalizedEntries.length === 0) {
        return undefined;
    }

    return normalizedEntries.reduce((sum, value) => sum + value, 0);
};

const getVariantTotalQuantity = (variant: any) => {
    const branchTotal = getTotalQuantityFromBranchStock(variant?.branchStock);
    if (typeof branchTotal === 'number') {
        return branchTotal;
    }

    const quantity = Number(variant?.quantity);
    return Number.isFinite(quantity) ? Math.max(0, quantity) : 0;
};

export const shouldForceProductOffline = (variants: any[] = []) => {
    if (variants.length === 0) {
        return true;
    }

    return variants.every((variant) => getVariantTotalQuantity(variant) <= 0);
};

export const applyInventoryMovementToVariant = (
    existingVariant: any,
    branchId: string,
    quantity: number,
    movementType: 'sale' | 'return',
    referenceId: string,
    allowNegativeStock: boolean,
    selectedItemIds?: string[]
) => {
    const normalizedQuantity = Math.max(0, Number(quantity) || 0);
    const currentQuantity = getBranchScopedQuantity(existingVariant, branchId);
    const quantityDelta = movementType === 'return' ? normalizedQuantity : -normalizedQuantity;
    const nextQuantity = currentQuantity + quantityDelta;

    if (!allowNegativeStock && nextQuantity < 0) {
        throw new Error(`Insufficient stock for variant ${existingVariant?.name || existingVariant?.id || 'unknown'}`);
    }

    const saleResult = movementType === 'return'
        ? { variant: restockIndividualItems(existingVariant, normalizedQuantity), soldItemIds: undefined as string[] | undefined }
        : sellIndividualItems(existingVariant, normalizedQuantity, referenceId, branchId, selectedItemIds);

    const branchStock = { ...(existingVariant?.branchStock || {}) };
    if (branchId && branchId !== 'all') {
        branchStock[branchId] = nextQuantity;
    }

    const totalQuantity = getTotalQuantityFromBranchStock(branchStock) ?? nextQuantity;

    return {
        variant: {
            ...saleResult.variant,
            quantity: totalQuantity,
            branchStock: Object.keys(branchStock).length > 0 ? branchStock : undefined
        },
        soldItemIds: saleResult.soldItemIds
    };
};
