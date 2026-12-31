import { toast } from "react-toastify";

const options = {
  position: "top-right",
  autoClose: 5000,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: "colored",
};

export default {
  success: (message) => toast.success(message, options),
  error: (message) => toast.error(message, options),
};
