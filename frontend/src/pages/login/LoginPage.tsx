import { Button, Card, Form, Input, Typography, message } from "antd";
import { LockOutlined, MobileOutlined } from "@ant-design/icons";
import { z } from "zod";
import { apiClient } from "../../api/client";
import { useNavigate } from "react-router-dom";

const schema = z.object({
  phone: z.string().regex(/^1\d{10}$/, "请输入正确的手机号"),
  password: z.string().min(6, "密码至少 6 位")
});

export function LoginPage() {
  const navigate = useNavigate();

  const onFinish = async (values: { phone: string; password: string }) => {
    const result = schema.safeParse(values);
    if (!result.success) {
      message.error(result.error.issues[0]?.message ?? "请输入完整信息");
      return;
    }
    try {
      const { data } = await apiClient.post("/auth/login", values);
      localStorage.setItem("access_token", data.access_token);
      message.success("登录成功");
      navigate("/");
    } catch (error: any) {
      message.error(error?.response?.data?.detail ?? "登录失败，请稍后重试");
    }
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <Typography.Title>公共安全多终端报警云协同系统</Typography.Title>
        <Typography.Paragraph>
          面向社区、学校、公园与街道的统一事件上报与协同处置平台。
        </Typography.Paragraph>
        <div className="login-tips">
          <Card className="login-tip-card">
            <Typography.Text strong>管理员账号</Typography.Text>
            <div>13800000000 / 123456</div>
          </Card>
          <Card className="login-tip-card">
            <Typography.Text strong>普通用户账号</Typography.Text>
            <div>13900000000 / 123456</div>
          </Card>
        </div>
      </div>
      <Card className="login-card">
        <Typography.Title level={3}>登录系统</Typography.Title>
        <Typography.Paragraph type="secondary">
          使用手机号和密码进入报警平台。
        </Typography.Paragraph>
        <Form layout="vertical" onFinish={onFinish} autoComplete="off">
          <Form.Item label="手机号" name="phone" rules={[{ required: true, message: "请输入手机号" }]}>
            <Input prefix={<MobileOutlined />} placeholder="请输入手机号" size="large" />
          </Form.Item>
          <Form.Item label="密码" name="password" rules={[{ required: true, message: "请输入密码" }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="请输入密码" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block size="large">
            进入平台
          </Button>
        </Form>
      </Card>
    </div>
  );
}
