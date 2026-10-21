"""
Health Vibe AI - Mobile PDF Performance Benchmarking & Network Simulation Engine
Version: 2.0.0 | High-Assurance Telehealth Mobile Diagnostics & SLA Verification

Simulates and validates PDF report generation and download performance over
weak mobile networks (2G EDGE, Slow 3G, Regular 3G, Throttled 4G) under limited
data bundle constraints (< 300KB SLA budget per Egyptian mobile carrier conditions).
"""

import math
import time
from dataclasses import dataclass, asdict
from typing import Dict, Any, List, Optional


# Egyptian Mobile & Low-Bandwidth Data Constraints
MAX_MOBILE_PDF_BUDGET_BYTES = 300 * 1024  # 307,200 bytes (Strict 300KB SLA)
RECOMMENDED_TARGET_BYTES = 50 * 1024      # 50KB ideal target for instant 2G/3G load
STANDARD_MOBILE_BUNDLE_MB = 500           # Typical entry-level 500MB Egyptian mobile package


@dataclass(frozen=True)
class MobileNetworkProfile:
    """Represents a realistic cellular mobile network connection profile."""
    name: str
    display_name_ar: str
    bandwidth_kbps: float       # Effective downlink speed in kilobits per second
    rtt_latency_ms: float       # Round-Trip Time latency in milliseconds
    packet_loss_rate: float     # Estimated packet loss ratio (0.0 to 1.0)
    mtu_bytes: int = 1420       # Typical mobile TCP Maximum Transmission Unit
    max_acceptable_sla_s: float = 3.5  # Maximum acceptable download time under this profile


# Standardized Weak & Emerging Market Mobile Connection Profiles
MOBILE_PROFILES: Dict[str, MobileNetworkProfile] = {
    "2g_edge": MobileNetworkProfile(
        name="2g_edge",
        display_name_ar="شبكة الجيل الثاني الضعيفة (2G EDGE - 100 kbps)",
        bandwidth_kbps=100.0,
        rtt_latency_ms=650.0,
        packet_loss_rate=0.03,
        max_acceptable_sla_s=4.0
    ),
    "3g_slow": MobileNetworkProfile(
        name="3g_slow",
        display_name_ar="شبكة الجيل الثالث البطيئة (3G Slow UMTS - 384 kbps)",
        bandwidth_kbps=384.0,
        rtt_latency_ms=320.0,
        packet_loss_rate=0.015,
        max_acceptable_sla_s=2.0
    ),
    "3g_good": MobileNetworkProfile(
        name="3g_good",
        display_name_ar="شبكة الجيل الثالث القياسية (3G HSPA - 1.5 Mbps)",
        bandwidth_kbps=1500.0,
        rtt_latency_ms=120.0,
        packet_loss_rate=0.005,
        max_acceptable_sla_s=1.0
    ),
    "4g_throttled": MobileNetworkProfile(
        name="4g_throttled",
        display_name_ar="شبكة الجيل الرابع المحدودة (4G Throttled - 3 Mbps)",
        bandwidth_kbps=3000.0,
        rtt_latency_ms=65.0,
        packet_loss_rate=0.001,
        max_acceptable_sla_s=0.5
    )
}


class MobilePdfBenchmark:
    """Benchmarking and simulation utility for mobile PDF delivery."""

    @staticmethod
    def simulate_download_metrics(
        pdf_size_bytes: int,
        profile: MobileNetworkProfile,
        generation_time_ms: float = 15.0,
        enable_http_gzip_overhead: bool = True
    ) -> Dict[str, Any]:
        """
        Simulates end-to-end PDF download performance across the given network profile.
        
        Calculates:
          1. TTFB (Time To First Byte): TCP 3-way handshake (1.5 RTT) + TLS handshake (1 RTT) + Server Generation.
          2. Transfer Time: Network serialization of IP packets + TCP slow start + packet retransmissions.
          3. Total E2E Latency: TTFB + Transfer Time.
          4. Effective Throughput: Actual KB/s received by the mobile device.
          5. Data Quota Impact: Percentage of 500MB monthly mobile bundle consumed.
        """
        # 1. Packet & TCP overhead calculation
        effective_payload_bytes = pdf_size_bytes
        packet_count = math.ceil(effective_payload_bytes / profile.mtu_bytes) if profile.mtu_bytes > 0 else 1
        tcp_ip_overhead_bytes = packet_count * 40  # 20 bytes IP + 20 bytes TCP headers
        total_wire_bytes = effective_payload_bytes + tcp_ip_overhead_bytes

        # Add retransmission penalty from packet loss
        retransmissions = math.ceil(packet_count * profile.packet_loss_rate)
        total_wire_bytes += retransmissions * profile.mtu_bytes

        # 2. TTFB (Time to First Byte in ms)
        # 1.5 RTT for TCP 3-way handshake + 1.0 RTT for TLS resumption + server generation time
        network_handshake_ms = profile.rtt_latency_ms * 2.5
        ttfb_ms = round(network_handshake_ms + generation_time_ms, 2)

        # 3. Transfer duration (in seconds)
        # Bandwidth in bytes per second
        bandwidth_bytes_per_sec = (profile.bandwidth_kbps * 1000.0) / 8.0
        pure_transfer_s = total_wire_bytes / bandwidth_bytes_per_sec

        # TCP Slow Start delay (starts at 10 MSS packets window, doubles each RTT)
        rtt_s = profile.rtt_latency_ms / 1000.0
        slow_start_rounds = max(0, math.ceil(math.log2(max(1, packet_count / 10))))
        slow_start_delay_s = slow_start_rounds * rtt_s

        transfer_time_s = round(pure_transfer_s + slow_start_delay_s, 3)
        total_e2e_time_s = round((ttfb_ms / 1000.0) + transfer_time_s, 3)

        # 4. Effective Throughput (KB/s)
        effective_throughput_kbps = round((pdf_size_bytes * 8.0 / 1000.0) / max(0.001, total_e2e_time_s), 2)

        # 5. Mobile Data Quota Accounting (500MB Standard Bundle)
        quota_consumed_kb = round(total_wire_bytes / 1024.0, 2)
        quota_consumed_mb = round(total_wire_bytes / (1024.0 * 1024.0), 4)
        bundle_consumption_pct = round((quota_consumed_mb / STANDARD_MOBILE_BUNDLE_MB) * 100.0, 5)

        # 6. SLA Checks
        is_under_300kb_budget = pdf_size_bytes <= MAX_MOBILE_PDF_BUDGET_BYTES
        is_sla_download_time_met = total_e2e_time_s <= profile.max_acceptable_sla_s
        is_overall_sla_compliant = is_under_300kb_budget and is_sla_download_time_met

        return {
            "profile_name": profile.name,
            "profile_display_name_ar": profile.display_name_ar,
            "nominal_bandwidth_kbps": profile.bandwidth_kbps,
            "rtt_latency_ms": profile.rtt_latency_ms,
            "packet_loss_rate_pct": round(profile.packet_loss_rate * 100.0, 2),
            "file_size_bytes": pdf_size_bytes,
            "file_size_kb": round(pdf_size_bytes / 1024.0, 2),
            "total_wire_bytes": total_wire_bytes,
            "packet_count": packet_count,
            "server_generation_ms": generation_time_ms,
            "ttfb_ms": ttfb_ms,
            "transfer_time_s": transfer_time_s,
            "total_e2e_download_time_s": total_e2e_time_s,
            "effective_throughput_kbps": effective_throughput_kbps,
            "mobile_quota_consumed_kb": quota_consumed_kb,
            "mobile_quota_consumed_mb": quota_consumed_mb,
            "mobile_bundle_percentage_500mb": bundle_consumption_pct,
            "sla_max_acceptable_time_s": profile.max_acceptable_sla_s,
            "sla_under_300kb_budget": is_under_300kb_budget,
            "sla_download_time_passed": is_sla_download_time_met,
            "sla_overall_compliant": is_overall_sla_compliant
        }

    @classmethod
    def evaluate_pdf_payload(
        cls,
        pdf_bytes: bytes,
        generation_time_ms: float = 15.0,
        custom_profiles: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Executes a comprehensive mobile performance audit across all profiles.
        Returns a complete summary suitable for API telemetry, diagnostics, and test suites.
        """
        size_bytes = len(pdf_bytes)
        target_profiles = custom_profiles or list(MOBILE_PROFILES.keys())

        simulations = {}
        all_passed = True

        for p_key in target_profiles:
            if p_key in MOBILE_PROFILES:
                prof = MOBILE_PROFILES[p_key]
                sim_res = cls.simulate_download_metrics(size_bytes, prof, generation_time_ms)
                simulations[p_key] = sim_res
                if not sim_res["sla_overall_compliant"]:
                    all_passed = False

        return {
            "file_size_bytes": size_bytes,
            "file_size_kb": round(size_bytes / 1024.0, 2),
            "max_budget_bytes": MAX_MOBILE_PDF_BUDGET_BYTES,
            "budget_headroom_kb": round((MAX_MOBILE_PDF_BUDGET_BYTES - size_bytes) / 1024.0, 2),
            "budget_usage_percentage": round((size_bytes / MAX_MOBILE_PDF_BUDGET_BYTES) * 100.0, 2),
            "is_under_300kb_sla": size_bytes <= MAX_MOBILE_PDF_BUDGET_BYTES,
            "generation_time_ms": generation_time_ms,
            "simulations": simulations,
            "all_mobile_slas_compliant": all_passed,
            "mobile_readiness_level": "OPTIMAL_INSTANT_LOAD" if size_bytes < RECOMMENDED_TARGET_BYTES else "COMPLIANT_MOBILE"
        }
