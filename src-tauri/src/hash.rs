//! Shared hashing helper for cache keys and cache directory names.

use sha2::{Digest, Sha256};

/// Returns the lowercase hex SHA-256 of `input`.
pub fn sha256_hex(input: &str) -> String {
	let mut hasher = Sha256::new();
	hasher.update(input.as_bytes());
	let digest = hasher.finalize();
	digest.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(test)]
mod tests {
	use super::*;

	#[test]
	fn produces_stable_hex_digests() {
		let digest = sha256_hex("/photos/trip");
		assert_eq!(digest, sha256_hex("/photos/trip"));
		assert_eq!(digest.len(), 64);
		assert!(digest.chars().all(|letter| letter.is_ascii_hexdigit()));
		assert_ne!(digest, sha256_hex("/photos/other"));
	}
}
