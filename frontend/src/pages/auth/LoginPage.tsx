import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bot, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { useAuth } from '@/context/AuthContext';
import { LoginFormValues, loginSchema } from '@/lib/validations';
import { cn } from '@/lib/utils';

export const LoginPage: React.FC = () => {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [googlePending, setGooglePending] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'admin@basketlane.ai',
      password: 'Admin@123',
      role: 'admin',
    },
  });

  const selectedRole = watch('role');

  const onGoogleCredential = async (credential: string) => {
    setSubmitError(null);
    setGooglePending(true);
    try {
      await loginWithGoogle(credential);
      navigate('/dashboard');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Google sign-in failed. Please try again.');
    } finally {
      setGooglePending(false);
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    try {
      await login(values);
      navigate('/dashboard');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    }
  };

  const applyDemoPreset = (role: 'admin' | 'agent') => {
    setValue('role', role);
    setValue('email', role === 'admin' ? 'admin@basketlane.ai' : 'agent1@basketlane.ai');
    setValue('password', role === 'admin' ? 'Admin@123' : 'Agent@123');
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2 bg-background">
      {/* Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-navy p-10 text-white relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-violet-brand/25 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-brand/30 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-brand to-violet-brand shadow-lg">
            <Bot className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">Basket Lane AI</p>
            <p className="text-xs text-indigo-300">Intelligent E-Commerce Support Platform</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-indigo-200">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            Enterprise Support & Guardrail Suite
          </div>
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Autonomous resolution with human-approved accountability.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Classify intents, verify order milestones, enforce 30-day refund policies, and neutralize prompt injection attacks from one unified command center.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <p className="mt-2 text-xs font-semibold">Zero Unapproved Payouts</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Every refund awaits human sign-off.</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <UserCheck className="h-5 w-5 text-violet-300" />
              <p className="mt-2 text-xs font-semibold">Role-Aware Workspace</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Tailored controls for Admins & Agents.</p>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Basket Lane Commerce Inc. · Production-Style Demo Environment
        </p>
      </div>

      {/* Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <Card className="w-full max-w-md p-6 sm:p-8 shadow-card">
          <div className="mb-6">
            <div className="flex items-center gap-2 lg:hidden mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
                <Bot className="h-4 w-4" />
              </div>
              <span className="font-bold text-foreground">Basket Lane AI</span>
            </div>
            <h2 className="text-xl font-bold text-foreground">Sign in to your workspace</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Select your role and authenticate to access support operations.
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-2">
            {(['admin', 'agent'] as const).map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => applyDemoPreset(role)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left transition-all',
                  selectedRole === role
                    ? 'border-primary bg-secondary/70 ring-1 ring-primary'
                    : 'border-border hover:bg-muted/60'
                )}
              >
                <p className="text-xs font-semibold capitalize text-foreground">
                  {role === 'admin' ? 'Admin' : 'Support Agent'}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {role === 'admin' ? 'Full governance & settings' : 'Queues, refunds & chat'}
                </p>
              </button>
            ))}
          </div>

          {submitError && (
            <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {submitError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Work Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input id="email" type="email" className="pl-9" placeholder="name@basketlane.ai" {...register('email')} />
              </div>
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  className="pl-9 pr-10"
                  placeholder="••••••••"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : `Sign in as ${selectedRole === 'admin' ? 'Admin' : 'Support Agent'}`}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-[11px] uppercase tracking-wide text-muted-foreground">or</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <GoogleSignInButton onCredential={onGoogleCredential} onError={setSubmitError} disabled={isSubmitting || googlePending} />

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Need a team account?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
};
