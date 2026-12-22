import { commands } from '@/platform/tauri/bindings';

export function queryPairCopresence(input: {
    leftId: string;
    leftName: string;
    rightId: string;
    rightName: string;
    feedLocations: string[];
}) {
    return commands.appJiraiPairCopresence(
        input.leftId,
        input.leftName,
        input.rightId,
        input.rightName,
        input.feedLocations
    );
}
