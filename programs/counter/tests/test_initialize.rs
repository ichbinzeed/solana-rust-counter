use {
    anchor_lang::{
        prelude::Pubkey,
        solana_program::{instruction::Instruction, system_program},
        AccountDeserialize, InstructionData, ToAccountMetas,
    },
    litesvm::LiteSVM,
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

fn send(svm: &mut LiteSVM, payer: &Keypair, instruction: Instruction) -> bool {
    svm.expire_blockhash();
    let message = Message::new_with_blockhash(
        &[instruction],
        Some(&payer.pubkey()),
        &svm.latest_blockhash(),
    );
    let tx = VersionedTransaction::try_new(VersionedMessage::Legacy(message), &[payer]).unwrap();
    svm.send_transaction(tx).is_ok()
}

fn initialize(user: Pubkey, counter: Pubkey, count: u64) -> Instruction {
    Instruction::new_with_bytes(
        counter::id(),
        &counter::instruction::Initialize { count }.data(),
        counter::accounts::Initialize {
            counter,
            user,
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    )
}

fn update(counter: Pubkey, authority: Pubkey, data: Vec<u8>) -> Instruction {
    Instruction::new_with_bytes(
        counter::id(),
        &data,
        counter::accounts::Update { counter, authority }.to_account_metas(None),
    )
}

fn close(counter: Pubkey, authority: Pubkey) -> Instruction {
    Instruction::new_with_bytes(
        counter::id(),
        &counter::instruction::Close {}.data(),
        counter::accounts::Close { counter, authority }.to_account_metas(None),
    )
}

fn read_counter(svm: &LiteSVM, address: Pubkey) -> counter::Counter {
    let account = svm.get_account(&address).unwrap();
    counter::Counter::try_deserialize(&mut account.data.as_slice()).unwrap()
}

#[test]
fn pda_lifecycle_and_legacy_accounts() {
    let mut svm = LiteSVM::new();
    let program = include_bytes!(concat!(
        env!("CARGO_MANIFEST_DIR"),
        "/../../target/test-deploy/counter.so"
    ));
    svm.add_program(counter::id(), program).unwrap();

    let alice = Keypair::new();
    let bob = Keypair::new();
    svm.airdrop(&alice.pubkey(), 1_000_000_000).unwrap();
    svm.airdrop(&bob.pubkey(), 1_000_000_000).unwrap();
    let pda = |wallet: Pubkey| {
        Pubkey::find_program_address(&[b"counter", wallet.as_ref()], &counter::id()).0
    };
    let alice_counter = pda(alice.pubkey());
    let bob_counter = pda(bob.pubkey());
    assert_ne!(alice_counter, bob_counter);
    assert_eq!(
        pda(Pubkey::default()).to_string(),
        "5LzMUv8NLKzgSW9Y1hDdYeqyX2DWqjzzD3zRNQHWszeF"
    );

    assert!(send(
        &mut svm,
        &alice,
        initialize(alice.pubkey(), alice_counter, 7)
    ));
    assert_eq!(read_counter(&svm, alice_counter).counter, 7);
    assert_eq!(read_counter(&svm, alice_counter).authority, alice.pubkey());
    assert!(!send(
        &mut svm,
        &alice,
        initialize(alice.pubkey(), alice_counter, 9)
    ));
    assert!(!send(
        &mut svm,
        &alice,
        initialize(alice.pubkey(), Pubkey::new_unique(), 9)
    ));
    assert!(send(
        &mut svm,
        &bob,
        initialize(bob.pubkey(), bob_counter, 3)
    ));
    assert!(!send(
        &mut svm,
        &bob,
        update(
            alice_counter,
            bob.pubkey(),
            counter::instruction::Increment {}.data()
        )
    ));
    assert!(send(
        &mut svm,
        &alice,
        update(
            alice_counter,
            alice.pubkey(),
            counter::instruction::Increment {}.data()
        )
    ));
    assert!(send(
        &mut svm,
        &alice,
        update(
            alice_counter,
            alice.pubkey(),
            counter::instruction::Decrement {}.data()
        )
    ));
    assert_eq!(read_counter(&svm, alice_counter).counter, 7);

    // Accounts created before the PDA upgrade must remain usable and closable.
    let legacy = Pubkey::new_unique();
    svm.set_account(legacy, svm.get_account(&alice_counter).unwrap())
        .unwrap();
    assert!(send(
        &mut svm,
        &alice,
        update(
            legacy,
            alice.pubkey(),
            counter::instruction::Increment {}.data()
        )
    ));
    assert_eq!(read_counter(&svm, legacy).counter, 8);
    assert!(send(&mut svm, &alice, close(legacy, alice.pubkey())));
    assert!(svm.get_account(&legacy).is_none());

    assert!(send(&mut svm, &alice, close(alice_counter, alice.pubkey())));
    assert!(svm.get_account(&alice_counter).is_none());
    assert!(send(
        &mut svm,
        &alice,
        initialize(alice.pubkey(), alice_counter, 12)
    ));
    assert_eq!(read_counter(&svm, alice_counter).counter, 12);
}
