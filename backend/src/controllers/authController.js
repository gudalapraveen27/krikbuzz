import { login, signup } from "../services/authService.js";
export const signupUser = async (req, res) => res.status(201).json(await signup(req.body));
export const loginUser = async (req, res) => res.json(await login(req.body));
