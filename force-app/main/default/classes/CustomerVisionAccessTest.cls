/**
 * Data rules of Customer Vision and the access given by its permission sets.
 * Record visibility for site users depends on the sharing set and site profile
 * in the org, so it is checked manually and not here.
 */
@isTest
private class CustomerVisionAccessTest {
  private static final String ADMIN_PERMISSION_SET = 'Customer_Vision_Admin';
  private static final String SITE_PERMISSION_SET = 'Customer_Vision_Site_User';
  private static final Integer BULK_COUNT = 251;

  @isTest
  static void insertVision_withAccount_isLinkedToAccount() {
    User admin = createAdmin();
    Account parentAccount = createAccount('Coral', admin.Id);
    Customer_Vision__c vision = newVision(parentAccount.Id);

    Test.startTest();
    System.runAs(admin) {
      insert as user vision;
    }
    Test.stopTest();

    Assert.areEqual(
      parentAccount.Id,
      [
        SELECT Account__c
        FROM Customer_Vision__c
        WHERE Id = :vision.Id
        WITH SYSTEM_MODE
      ]
      .Account__c,
      'The record is linked to the Account'
    );
  }

  @isTest
  static void insertVision_withoutAccount_isRejected() {
    User admin = createAdmin();
    Customer_Vision__c vision = newVision(null);
    StatusCode failure;

    Test.startTest();
    System.runAs(admin) {
      try {
        insert as user vision;
      } catch (DmlException error) {
        failure = error.getDmlType(0);
      }
    }
    Test.stopTest();

    Assert.areEqual(
      StatusCode.REQUIRED_FIELD_MISSING,
      failure,
      'Account is required'
    );
    Assert.areEqual(0, countVisions(), 'No record is created');
  }

  @isTest
  static void insertVision_invalidEmail_isRejected() {
    User admin = createAdmin();
    Customer_Vision__c vision = newVision(createAccount('Coral', admin.Id).Id);
    vision.Email__c = 'not-an-email';
    StatusCode failure;

    Test.startTest();
    System.runAs(admin) {
      try {
        insert as user vision;
      } catch (DmlException error) {
        failure = error.getDmlType(0);
      }
    }
    Test.stopTest();

    Assert.areEqual(
      StatusCode.INVALID_EMAIL_ADDRESS,
      failure,
      'The email format is checked'
    );
    Assert.areEqual(0, countVisions(), 'No record is created');
  }

  @isTest
  static void insertVisions_bulk_savesEveryRecord() {
    User admin = createAdmin();
    Account parentAccount = createAccount('Coral', admin.Id);
    List<Customer_Vision__c> visions = new List<Customer_Vision__c>();
    for (Integer index = 0; index < BULK_COUNT; index++) {
      visions.add(newVision(parentAccount.Id));
    }

    Test.startTest();
    System.runAs(admin) {
      insert as user visions;
    }
    Test.stopTest();

    Assert.areEqual(BULK_COUNT, countVisions(), 'Every record is saved');
  }

  @isTest
  static void getVisions_twoAccounts_returnsOnlySelectedAccountRecords() {
    User admin = createAdmin();
    Account selected = createAccount('Coral', admin.Id);
    Account other = createAccount('Reef', admin.Id);
    Id expectedId = CustomerVisionTestDataFactory.createVisions(
        selected.Id,
        admin.Id,
        1
      )[0]
      .Id;
    CustomerVisionTestDataFactory.createVisions(other.Id, admin.Id, 2);

    CustomerVisionController.VisionPage page;
    Test.startTest();
    System.runAs(admin) {
      page = CustomerVisionController.getVisions(selected.Id, null, null, null);
    }
    Test.stopTest();

    Assert.areEqual(1, page.records.size(), 'Only one record is returned');
    Assert.areEqual(expectedId, page.records[0].Id, 'It is the linked record');
  }

  @isTest
  static void adminPermissionSet_allowsViewAndCreateOfBothObjects() {
    User admin = createAdmin();
    Account newAccount = new Account(Name = 'Zephyr Coral');

    CustomerVisionController.AccountSearchResult accounts;
    CustomerVisionController.VisionPage visions;
    Test.startTest();
    System.runAs(admin) {
      insert as user newAccount;
      insert as user newVision(newAccount.Id);
      accounts = CustomerVisionController.searchAccounts('Zephyr');
      visions = CustomerVisionController.getVisions(
        newAccount.Id,
        null,
        null,
        null
      );
    }
    Test.stopTest();

    Assert.areEqual(1, accounts.accounts.size(), 'The Account can be viewed');
    Assert.areEqual(1, visions.records.size(), 'The record can be viewed');
  }

  @isTest
  static void sitePermissionSet_allowsVisionButNotAccountCreation() {
    User siteUser = CustomerVisionTestDataFactory.createUserWithPermissionSet(
      'cvsite',
      SITE_PERMISSION_SET
    );
    Account parentAccount = createAccount('Coral', siteUser.Id);
    Boolean accountRejected = false;

    CustomerVisionController.VisionPage visions;
    Test.startTest();
    System.runAs(siteUser) {
      insert as user newVision(parentAccount.Id);
      visions = CustomerVisionController.getVisions(
        parentAccount.Id,
        null,
        null,
        null
      );
      try {
        insert as user new Account(Name = 'Not Allowed');
      } catch (DmlException error) {
        accountRejected = true;
      } catch (SecurityException error) {
        accountRejected = true;
      }
    }
    Test.stopTest();

    Assert.areEqual(1, visions.records.size(), 'The record is created');
    Assert.isTrue(accountRejected, 'Account creation is refused');
    Assert.areEqual(
      1,
      [SELECT COUNT() FROM Account WITH SYSTEM_MODE],
      'Only the setup Account exists'
    );
  }

  @isTest
  static void noPermissionSet_cannotViewOrCreateVisions() {
    User stranger = CustomerVisionTestDataFactory.createUser('cvnone', false);
    Account parentAccount = createAccount('Coral', UserInfo.getUserId());
    CustomerVisionTestDataFactory.createVisions(
      parentAccount.Id,
      UserInfo.getUserId(),
      1
    );
    Boolean createRejected = false;

    CustomerVisionController.VisionPage visions;
    Test.startTest();
    System.runAs(stranger) {
      visions = CustomerVisionController.getVisions(
        parentAccount.Id,
        null,
        null,
        null
      );
      try {
        insert as user newVision(parentAccount.Id);
      } catch (DmlException error) {
        createRejected = true;
      } catch (SecurityException error) {
        createRejected = true;
      }
    }
    Test.stopTest();

    Assert.isFalse(visions.hasAccess, 'Viewing is refused');
    Assert.areEqual(0, visions.records.size(), 'No record is returned');
    Assert.isTrue(createRejected, 'Creation is refused');
    Assert.areEqual(1, countVisions(), 'Only the setup record exists');
  }

  @isTest
  static void getVisions_quoteAndWildcardSearch_returnsNothing() {
    User admin = createAdmin();
    Id accountId = createAccount('Coral', admin.Id).Id;
    CustomerVisionTestDataFactory.createVisions(accountId, admin.Id, 3);

    Integer quote;
    Integer injection;
    Integer percent;
    Integer underscore;
    Integer backslash;
    Test.startTest();
    System.runAs(admin) {
      quote = countMatches(accountId, '\'');
      injection = countMatches(accountId, 'a\' OR \'');
      percent = countMatches(accountId, '%');
      underscore = countMatches(accountId, '_');
      backslash = countMatches(accountId, '\\');
    }
    Test.stopTest();

    Assert.areEqual(0, quote, 'A quote is treated as text');
    Assert.areEqual(0, injection, 'A quoted condition is treated as text');
    Assert.areEqual(0, percent, 'A percent sign is not a wildcard');
    Assert.areEqual(0, underscore, 'An underscore is not a wildcard');
    Assert.areEqual(0, backslash, 'A backslash is treated as text');
  }

  private static Integer countMatches(Id accountId, String term) {
    return CustomerVisionController.getVisions(accountId, term, null, null)
      .records.size();
  }

  private static User createAdmin() {
    return CustomerVisionTestDataFactory.createUserWithPermissionSet(
      'cvadmin',
      ADMIN_PERMISSION_SET
    );
  }

  private static Account createAccount(String name, Id ownerId) {
    return CustomerVisionTestDataFactory.createAccounts(
      new List<String>{ name },
      ownerId
    )[0];
  }

  private static Customer_Vision__c newVision(Id accountId) {
    return new Customer_Vision__c(
      Account__c = accountId,
      Customer_Name__c = 'Ada',
      Email__c = 'ada@example.com'
    );
  }

  private static Integer countVisions() {
    return [SELECT COUNT() FROM Customer_Vision__c WITH SYSTEM_MODE];
  }
}
