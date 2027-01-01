import { App, Button } from "antd";
import { CopyOutlined } from "@ant-design/icons";

interface Props {
    order: {
        receiverName?: string | null;
        receiverPhone?: string | null;
        receiverAddress?: string | null;
    };
}

export function CopyAddressButton({ order }: Props) {
    const { message } = App.useApp();

    const valid = Boolean(
        order.receiverName &&
        order.receiverPhone &&
        order.receiverAddress
    );

    async function copy() {
        if (!valid) return;

        const text = [
            order.receiverName,
            order.receiverPhone,
            order.receiverAddress,
        ].join("，");

        try {
            await navigator.clipboard.writeText(text);
            message.success("收货地址已复制");
        } catch {
            message.error("复制失败，请手动复制地址");
        }
    }

    return (
        <Button
            icon={<CopyOutlined />}
            disabled={!valid}
            onClick={copy}
        >
            一键复制地址
        </Button>
    );
}
