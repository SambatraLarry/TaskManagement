import Icon from "../../assets/imgs/icon.png";

export default function Logo() {
    return (
        <span className="flex items-center gap-2.5 text-[15px] font-bold whitespace-nowrap">
            <img src={Icon} alt="" className="size-[38px]" />
            TaskManagement
        </span>
    );
}
